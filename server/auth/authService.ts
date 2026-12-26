import { requiresVerification, issueCode, verifyCode } from "./verify";
import passport from "passport";
import bcrypt from "bcryptjs";
import session from "express-session";
import connectPg from "connect-pg-simple";
import type { Express, RequestHandler, Request, Response } from "express";
import { z } from "zod";
import { db, pool } from "../db";
import {
  users,
  sessions,
  mobileSessions,
  households,
  householdMembers,
  type User,
} from "../../shared/schema";
import { eq, and, gt, sql, ne } from "drizzle-orm";
import { email, name, password, Problem } from "../http";
import { digest, join, token } from "../access";
import { deliver, hasMail } from "../mail";
import { photoInput, withPhotos } from "../storage/supabaseStorage";

const login = z.object({
  email,
  password: z.string().min(1).max(512),
  verificationCode: z
    .string()
    .regex(/^\d{8}$/)
    .optional(),
  inviteToken: z.string().length(64).optional(),
});
const register = login.extend({
  password,
  firstName: z.string().trim().max(120).optional(),
  lastName: z.string().trim().max(120).optional(),
});
const matches = (value: string) => sql`lower(${users.email}) = ${value}`;
const publicUser = (u: User) => ({
  id: u.id,
  email: u.email,
  firstName: u.firstName,
  lastName: u.lastName,
  profileImageUrl: u.profileImageUrl,
  receivesNotifications: u.receivesNotifications,
});

export async function setupAuth(app: Express) {
  const ttl = 7 * 86400;
  app.use(
    session({
      secret: process.env.SESSION_SECRET!,
      resave: false,
      saveUninitialized: false,
      store: new (connectPg(session))({
        pool,
        tableName: "sessions",
        ttl,
        createTableIfMissing: false,
      }),
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: ttl * 1000,
      },
    }),
  );
  app.use(passport.initialize(), passport.session());
  passport.serializeUser((user: any, done) => done(null, user.id));
  passport.deserializeUser(async (id: string, done) => {
    try {
      const [user] = await db.select().from(users).where(eq(users.id, id));
      done(
        null,
        user && (!requiresVerification() || user.verifiedAt) ? user : false,
      );
    } catch (e) {
      done(e);
    }
  });
}

// A mobile credential must never silently fall back to another account's cookie.
export const isAuthenticated: RequestHandler = async (req, res, next) => {
  const header = req.get("authorization");
  if (header) {
    const match = /^Bearer ([a-f0-9]{64})$/.exec(header);
    if (match) {
      const [session] = await db
        .select({ user: users })
        .from(mobileSessions)
        .innerJoin(users, eq(users.id, mobileSessions.userId))
        .where(
          and(
            eq(mobileSessions.tokenHash, digest(match[1])),
            gt(mobileSessions.expiresAt, new Date()),
          ),
        );
      const user = session?.user;
      if (user && (!requiresVerification() || user.verifiedAt)) {
        req.user = user;
        return next();
      }
    }
  } else if (req.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ message: "Please sign in again." });
};

async function signedIn(req: Request, res: Response, user: User) {
  const identity = await withPhotos(publicUser(user));
  if (req.get("x-tend-client") === "mobile") {
    const apiToken = token();
    await db
      .delete(mobileSessions)
      .where(sql`${mobileSessions.expiresAt} <= now()`);
    await db
      .insert(mobileSessions)
      .values({
        userId: user.id,
        tokenHash: digest(apiToken),
        expiresAt: new Date(Date.now() + 30 * 86400000),
      });
    return res.json({ ...identity, apiToken });
  }
  await new Promise<void>((resolve, reject) =>
    req.login(user, (e) => (e ? reject(e) : resolve())),
  );
  return res.json(identity);
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function invalidate(tx: Tx, id: string) {
  await tx.delete(mobileSessions).where(eq(mobileSessions.userId, id));
  await tx
    .delete(sessions)
    .where(sql`${sessions.sess}->'passport'->>'user' = ${id}`);
}
const revoke = {
  apiToken: null,
  resetToken: null,
  resetTokenExpiresAt: null,
  emailConfirmToken: null,
  emailConfirmExpiresAt: null,
  pendingEmail: null,
  calendarToken: null,
};

export function registerAuthRoutes(app: Express) {
  app.post("/api/auth/register", async (req, res) => {
    const data = register.parse(req.body);
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(matches(data.email));
    if (existing.length) throw new Problem(409, "Email already registered.");
    if (requiresVerification() && !data.inviteToken) {
      if (!data.verificationCode)
        return res.status(202).json(await issueCode(data.email));
      await verifyCode(data.email, data.verificationCode);
    }
    const passwordHash = await bcrypt.hash(data.password, 12);
    const user = await db.transaction(async (tx) => {
      const [u] = await tx
        .insert(users)
        .values({
          email: data.email,
          passwordHash,
          verifiedAt:
            requiresVerification() || data.inviteToken ? new Date() : null,
          firstName: data.firstName,
          lastName: data.lastName,
        })
        .returning();
      if (data.inviteToken) await join(tx, u.id, data.email, data.inviteToken);
      else
        await tx
          .insert(households)
          .values({ ownerId: u.id, name: "My Family" });
      return u;
    });
    await signedIn(req, res, user);
  });
  app.post("/api/auth/login", async (req, res) => {
    const data = login.parse(req.body);
    const [user] = await db.select().from(users).where(matches(data.email));
    if (
      !user?.passwordHash ||
      !(await bcrypt.compare(data.password, user.passwordHash))
    )
      throw new Problem(401, "Invalid email or password.");
    const invite = data.inviteToken;
    if (requiresVerification() && !user.verifiedAt && !invite) {
      if (!data.verificationCode)
        return res.status(202).json(await issueCode(data.email));
      await verifyCode(data.email, data.verificationCode);
    }
    if (invite || (requiresVerification() && !user.verifiedAt)) {
      await db.transaction(async (tx) => {
        if (invite) await join(tx, user.id, data.email, invite);
        if (!user.verifiedAt) {
          await invalidate(tx, user.id);
          await tx
            .update(users)
            .set({ verifiedAt: new Date() })
            .where(eq(users.id, user.id));
        }
      });
    }
    await signedIn(req, res, user);
  });
  app.get("/api/auth/user", isAuthenticated, async (req, res) => {
    res.json(await withPhotos(publicUser(req.user as User)));
  });
  app.put("/api/auth/user", isAuthenticated, async (req, res) => {
    const enabled = z
      .boolean()
      .parse(req.body.receives_notifications ?? req.body.receivesNotifications);
    const [u] = await db
      .update(users)
      .set({ receivesNotifications: enabled })
      .where(eq(users.id, (req.user as User).id))
      .returning();
    res.json(await withPhotos(publicUser(u)));
  });
  app.post("/api/auth/logout", async (req, res) => {
    const key = req.get("authorization")?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
    if (key)
      await db
        .delete(mobileSessions)
        .where(eq(mobileSessions.tokenHash, digest(key)));
    await new Promise<void>((resolve, reject) =>
      req.session.destroy((e) => (e ? reject(e) : resolve())),
    );
    res.clearCookie("connect.sid").json({ message: "Signed out." });
  });
  app.post("/api/auth/forgot-password", async (req, res) => {
    const mail = email.parse(req.body.email);
    if (!hasMail()) throw new Problem(503, "Email delivery is not configured.");
    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(matches(mail));
    if (user) {
      const raw = token();
      await db
        .update(users)
        .set({
          resetToken: digest(raw),
          resetTokenExpiresAt: new Date(Date.now() + 3600000),
        })
        .where(eq(users.id, user.id));
      try {
        await deliver(
          mail,
          "Reset your Tend password",
          "/reset-password?token=" + raw,
          "This link works once and expires in one hour. Ignore this email if you did not request it.",
        );
      } catch {
        await db
          .update(users)
          .set({ resetToken: null, resetTokenExpiresAt: null })
          .where(eq(users.resetToken, digest(raw)));
        console.error("Password recovery email failed.");
      }
    }
    res.json({
      message: "If an account exists, check your inbox for a reset link.",
    });
  });
  app.post("/api/auth/reset-password", async (req, res) => {
    const data = z
      .object({ token: z.string().length(64), password })
      .parse(req.body);
    const passwordHash = await bcrypt.hash(data.password, 12);
    await db.transaction(async (tx) => {
      const [u] = await tx
        .update(users)
        .set({
          ...revoke,
          passwordHash,
          verifiedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(users.resetToken, digest(data.token)),
            gt(users.resetTokenExpiresAt, new Date()),
          ),
        )
        .returning({ id: users.id });
      if (!u) throw new Problem(400, "Expired or invalid link.");
      await invalidate(tx, u.id);
    });
    res.json({ message: "Password reset. Please sign in again." });
  });
  app.post("/api/auth/update-profile", isAuthenticated, async (req, res) => {
    const user = req.user as User;
    const profileImageUrl = photoInput(req.body.profile_picture_url, user.id);
    await db
      .update(users)
      .set({ profileImageUrl })
      .where(eq(users.id, user.id));
    res.json({ success: true });
  });
  app.post("/api/auth/update-name", isAuthenticated, async (req, res) => {
    const data = z
      .object({
        firstName: name,
        lastName: z.string().trim().max(120).optional(),
      })
      .parse(req.body);
    await db
      .update(users)
      .set(data)
      .where(eq(users.id, (req.user as User).id));
    res.json({ success: true, ...data });
  });
  app.post("/api/auth/change-password", isAuthenticated, async (req, res) => {
    const u = req.user as User;
    const data = z
      .object({ currentPassword: z.string(), newPassword: password })
      .parse(req.body);
    if (
      !u.passwordHash ||
      !(await bcrypt.compare(data.currentPassword, u.passwordHash))
    )
      throw new Problem(400, "Incorrect current password.");
    const passwordHash = await bcrypt.hash(data.newPassword, 12);
    await db.transaction(async (tx) => {
      const [changed] = await tx
        .update(users)
        .set({ ...revoke, passwordHash, updatedAt: new Date() })
        .where(and(eq(users.id, u.id), eq(users.passwordHash, u.passwordHash!)))
        .returning({ id: users.id });
      if (!changed) throw new Problem(409, "Sign in again.");
      await invalidate(tx, u.id);
    });
    res.json({
      success: true,
      message: "Password changed. Please sign in again.",
    });
  });
  app.post(
    "/api/auth/request-email-change",
    isAuthenticated,
    async (req, res) => {
      const u = req.user as User;
      const data = z
        .object({ newEmail: email, password: z.string() })
        .parse(req.body);
      if (
        !u.passwordHash ||
        !(await bcrypt.compare(data.password, u.passwordHash))
      )
        throw new Problem(400, "Incorrect password.");
      if (
        (
          await db
            .select({ id: users.id })
            .from(users)
            .where(matches(data.newEmail))
        ).length
      )
        throw new Problem(409, "Email unavailable.");
      const raw = token();
      await db
        .update(users)
        .set({
          pendingEmail: data.newEmail,
          emailConfirmToken: digest(raw),
          emailConfirmExpiresAt: new Date(Date.now() + 3600000),
        })
        .where(and(eq(users.id, u.id), eq(users.passwordHash, u.passwordHash)));
      await deliver(
        data.newEmail,
        "Confirm your Tend email",
        "/confirm-email?token=" + raw,
        "Confirm this change within one hour.",
      );
      res.json({ success: true, message: "Check your new inbox." });
    },
  );
  app.post("/api/auth/confirm-email", async (req, res) => {
    const key = digest(z.string().length(64).parse(req.body.token));
    const updated = await db.transaction(async (tx) => {
      const [u] = await tx
        .select()
        .from(users)
        .where(
          and(
            eq(users.emailConfirmToken, key),
            gt(users.emailConfirmExpiresAt, new Date()),
          ),
        )
        .for("update");
      if (!u?.pendingEmail) throw new Problem(400, "Expired or invalid link.");
      if (
        (
          await tx
            .select({ id: users.id })
            .from(users)
            .where(and(matches(u.pendingEmail), ne(users.id, u.id)))
        ).length
      )
        throw new Problem(409, "Email unavailable.");
      await tx
        .update(users)
        .set({ ...revoke, email: u.pendingEmail, verifiedAt: new Date() })
        .where(eq(users.id, u.id));
      await tx
        .update(householdMembers)
        .set({ email: u.pendingEmail })
        .where(eq(householdMembers.userId, u.id));
      await invalidate(tx, u.id);
      return u.pendingEmail;
    });
    res.json({
      success: true,
      email: updated,
      message: "Email updated. Please sign in again.",
    });
  });
}

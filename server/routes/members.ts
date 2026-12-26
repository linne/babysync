import { unlinkMember } from "./account";
import { Router } from "express";
import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../db";
import {
  householdMembers as members,
  households,
  users,
} from "../../shared/schema";
import { family, families, token, digest, recentInvite, join } from "../access";
import { Problem, fields, name, email, date } from "../http";
import { isAuthenticated as auth } from "../auth/authService";
import { deliver } from "../mail";
import { photoInput, withPhotos } from "../storage/supabaseStorage";

const router = Router();
const info = z.object({
  name: name.optional(),
  babyName: z.string().trim().max(120).optional(),
  babyBirthDate: z
    .union([date, z.literal("")])
    .nullable()
    .optional(),
  parentAName: name.optional(),
  parentBName: name.optional(),
  nannyName: z.string().max(120).optional(),
  use24hFormat: z.boolean().optional(),
  babyPhotoUrl: z.string().nullable().optional(),
});
const memberFields = z.object({
  displayName: name,
  role: z.enum([
    "mom",
    "dad",
    "parent",
    "caregiver",
    "nanny",
    "grandparent",
    "other",
  ]),
  permission: z.enum(["admin", "user", "guest"]),
});
const invite = memberFields.extend({
  email,
  role: memberFields.shape.role.default("caregiver"),
  permission: memberFields.shape.permission.default("user"),
  householdId: z.string().optional(),
});
function publicMember<T extends { inviteToken: unknown }>(m: T) {
  const { inviteToken, ...rest } = m;
  return rest;
}

router.get("/api/households", auth, async (req: any, res) => {
  res.json(await withPhotos(await families(req.user.id)));
});
router.post("/api/households", auth, async (req: any, res) => {
  const data = info.omit({ babyPhotoUrl: true }).parse(fields(req.body));
  const result = await db.transaction(async (tx) => {
    // Both clients can bootstrap the same new account concurrently.
    await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, req.user.id))
      .for("update");
    const [existing] = await tx
      .select()
      .from(households)
      .where(eq(households.ownerId, req.user.id));
    if (existing) return existing;
    const [h] = await tx
      .insert(households)
      .values({ ...data, ownerId: req.user.id })
      .returning();
    return h;
  });
  res.json(await withPhotos(result));
});
router.put("/api/households/:id", auth, async (req: any, res) => {
  const h = await family(req.user.id, req.params.id, "manage");
  const data = info.parse(fields(req.body));
  if (data.babyPhotoUrl !== undefined)
    data.babyPhotoUrl = photoInput(data.babyPhotoUrl, h.id);
  const [result] = await db
    .update(households)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(households.id, h.id))
    .returning();
  res.json(await withPhotos(result));
});
router.post("/api/households/:id/select", auth, async (req: any, res) => {
  const h = await family(req.user.id, req.params.id);
  await db
    .update(users)
    .set({ activeHouseholdId: h.id })
    .where(eq(users.id, req.user.id));
  res.json({ id: h.id });
});
router.get("/api/household-members", auth, async (req: any, res) => {
  const list = await families(req.user.id);
  if (!list.length) return res.json([]);
  const h = req.query.household_id
    ? list.find((x) => x.id === req.query.household_id)
    : list[0];
  if (!h) throw new Problem(403, "Household unavailable.");
  const canManage = ["owner", "admin"].includes(h.permission);
  const rows = await db
    .select({ member: members, profilePictureUrl: users.profileImageUrl })
    .from(members)
    .leftJoin(users, eq(members.userId, users.id))
    .where(eq(members.householdId, h.id));
  const result: any[] = rows
    .filter((r) => canManage || r.member.status === "joined")
    .map(({ member, profilePictureUrl }) => ({
      ...publicMember(member),
      profilePictureUrl,
      email: canManage || member.userId === req.user.id ? member.email : null,
    }));
  const [owner] = await db.select().from(users).where(eq(users.id, h.ownerId));
  if (owner && !result.some((m) => m.userId === owner.id)) {
    result.unshift({
      id: "owner-" + owner.id,
      householdId: h.id,
      userId: owner.id,
      displayName:
        [owner.firstName, owner.lastName].filter(Boolean).join(" ") || "Owner",
      email: canManage ? owner.email : null,
      role: "parent",
      permission: "admin",
      status: "joined",
      profilePictureUrl: owner.profileImageUrl,
    });
  }
  res.json(await withPhotos(result));
});
router.post("/api/household-members", auth, async (req: any, res) => {
  const data = invite.parse(fields(req.body));
  const h = await family(req.user.id, data.householdId, "manage");
  if (data.permission === "admin" && h.permission !== "owner")
    throw new Problem(403, "Only owners can appoint managers.");
  const raw = token();
  const created = await db.transaction(async (tx) => {
    await tx
      .select({ id: households.id })
      .from(households)
      .where(eq(households.id, h.id))
      .for("update");
    const [owner] = await tx
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, h.ownerId));
    const [present] = await tx
      .select()
      .from(members)
      .where(
        and(
          eq(members.householdId, h.id),
          sql`lower(${members.email}) = ${data.email}`,
        ),
      );
    if (owner?.email?.toLowerCase() === data.email || present)
      throw new Problem(
        409,
        "Already invited or a member. Remove a pending invite before resending.",
      );
    const [row] = await tx
      .insert(members)
      .values({
        ...data,
        householdId: h.id,
        invitedBy: req.user.id,
        inviteToken: digest(raw),
      })
      .returning();
    return row;
  });
  try {
    await deliver(
      data.email,
      "Join a household on Tend",
      "/invite/" + raw,
      "You were invited to a household. Open this link with the invited email address within seven days.",
    );
  } catch (e) {
    await db
      .delete(members)
      .where(and(eq(members.id, created.id), eq(members.status, "pending")));
    throw e;
  }
  res.json(publicMember(created));
});
router.get("/api/invite/:token", async (req, res) => {
  const [row] = await db
    .select({ role: members.role, status: members.status })
    .from(members)
    .where(
      and(
        eq(members.inviteToken, digest(req.params.token)),
        eq(members.status, "pending"),
        recentInvite(),
      ),
    );
  if (!row) throw new Problem(404, "Invitation no longer available.");
  res.json(row);
});
router.post("/api/invite/:token/accept", auth, async (req: any, res) => {
  const id = await db.transaction((tx) =>
    join(tx, req.user.id, req.user.email.toLowerCase(), req.params.token),
  );
  res.json({ joined: true, householdId: id });
});
async function manage(userId: string, id: string) {
  const [m] = await db.select().from(members).where(eq(members.id, id));
  if (!m) throw new Problem(404, "Member unavailable.");
  const h = await family(userId, m.householdId, "manage");
  if (
    m.userId === h.ownerId ||
    m.userId === userId ||
    (m.permission === "admin" && h.permission !== "owner")
  )
    throw new Problem(403, "Cannot edit this membership.");
  return { m, h };
}
router.put("/api/household-members/:id", auth, async (req: any, res) => {
  const { h, m } = await manage(req.user.id, req.params.id);
  const data = memberFields.partial().parse(fields(req.body));
  if (data.permission === "admin" && h.permission !== "owner")
    throw new Problem(403, "Only owners can appoint managers.");
  const [row] = await db
    .update(members)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(members.id, m.id))
    .returning();
  res.json(publicMember(row));
});
router.delete("/api/household-members/:id", auth, async (req: any, res) => {
  const { m } = await manage(req.user.id, req.params.id);
  if (m.userId)
    await db.transaction((tx) =>
      unlinkMember(tx, m.householdId, m.userId!, m.id),
    );
  else
    await db
      .delete(members)
      .where(and(eq(members.id, m.id), eq(members.status, "pending")));
  res.json({ success: true });
});
export default router;

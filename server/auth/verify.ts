import { and, eq, gt, lt, sql } from "drizzle-orm";
import { createHmac, randomInt } from "node:crypto";
import { db } from "../db";
import { emailChallenges as codes } from "../../shared/schema";
import { Problem } from "../http";
import { deliver, hasMail } from "../mail";

export function requiresVerification() {
  return (
    process.env.NODE_ENV === "production" ||
    process.env.REQUIRE_VERIFICATION === "1"
  );
}
const hash = (email: string, code: string) =>
  createHmac("sha256", process.env.SESSION_SECRET!)
    .update("email-verification:" + email + ":" + code)
    .digest("hex");

export async function issueCode(email: string) {
  if (!hasMail())
    throw new Problem(
      503,
      "Verification email is unavailable. Please contact the operator.",
    );
  const code = String(randomInt(10000000, 100000000));
  const codeHash = hash(email, code);
  const now = new Date();
  const data = {
    email,
    codeHash,
    sentAt: now,
    expiresAt: new Date(+now + 600000),
    attempts: 0,
  };
  await db.delete(codes).where(lt(codes.expiresAt, now));
  const [created] = await db
    .insert(codes)
    .values(data)
    .onConflictDoUpdate({
      target: codes.email,
      set: data,
      setWhere: lt(codes.sentAt, new Date(+now - 60000)),
    })
    .returning({ email: codes.email });
  // A second tap during the cooldown must keep the original code valid.
  if (created) {
    try {
      await deliver(
        email,
        "Your Tend verification code",
        "/login",
        "Your code is " +
          code +
          ". Enter it in Tend within 10 minutes. If you did not request it, ignore this email.",
      );
    } catch (error) {
      await db
        .delete(codes)
        .where(and(eq(codes.email, email), eq(codes.codeHash, codeHash)));
      throw error;
    }
  }
  return {
    verificationRequired: true,
    message:
      "Enter the 8-digit code from your email. It expires in 10 minutes.",
  };
}

// One statement consumes a correct code. Wrong attempts persist even if signup fails.
export async function verifyCode(email: string, code: string) {
  const [used] = await db
    .delete(codes)
    .where(
      and(
        eq(codes.email, email),
        gt(codes.expiresAt, new Date()),
        lt(codes.attempts, 5),
        eq(codes.codeHash, hash(email, code)),
      ),
    )
    .returning({ email: codes.email });
  if (used) return;
  await db
    .update(codes)
    .set({ attempts: sql`${codes.attempts}+1` })
    .where(and(eq(codes.email, email), lt(codes.attempts, 5)));
  throw new Problem(
    400,
    "Invalid or expired code. You can request another after a minute.",
  );
}

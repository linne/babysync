import { eq, and, desc, inArray, gt, sql } from "drizzle-orm";
import { db } from "./db";
import { households, householdMembers, users } from "../shared/schema";
import { Problem } from "./http";
import { createHash, randomBytes } from "node:crypto";

export const token = () => randomBytes(32).toString("hex");
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const recentInvite = () =>
  gt(householdMembers.invitedAt, new Date(Date.now() - 7 * 86400000));

export async function families(userId: string) {
  const [user] = await db
    .select({ active: users.activeHouseholdId })
    .from(users)
    .where(eq(users.id, userId));
  const memberships = await db
    .select()
    .from(householdMembers)
    .where(
      and(
        eq(householdMembers.userId, userId),
        eq(householdMembers.status, "joined"),
      ),
    );
  const allowed = memberships.map((m) => m.householdId);
  const rows = await db
    .select()
    .from(households)
    .where(
      sql`${eq(households.ownerId, userId)} or ${inArray(households.id, allowed)}`,
    )
    .orderBy(desc(households.createdAt), households.id);
  return rows
    .map((h) => ({
      ...h,
      permission:
        h.ownerId === userId
          ? "owner"
          : memberships.find((m) => m.householdId === h.id)?.permission ||
            "guest",
    }))
    .sort(
      (a, b) => Number(b.id === user?.active) - Number(a.id === user?.active),
    );
}

export async function family(
  userId: string,
  requested?: unknown,
  mode: "read" | "write" | "manage" = "read",
) {
  const list = await families(userId);
  const row =
    requested === undefined ? list[0] : list.find((h) => h.id === requested);
  if (!row) throw new Problem(403, "Household unavailable.");
  if (mode !== "read" && !["owner", "admin", "user"].includes(row.permission))
    throw new Problem(403, "This household is view only.");
  if (mode === "manage" && !["owner", "admin"].includes(row.permission))
    throw new Problem(403, "Only household managers can change this.");
  return row;
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
export async function join(tx: Tx, userId: string, email: string, raw: string) {
  const [member] = await tx
    .update(householdMembers)
    .set({
      userId,
      status: "joined",
      joinedAt: new Date(),
      inviteToken: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(householdMembers.inviteToken, digest(raw)),
        eq(householdMembers.status, "pending"),
        sql`lower(${householdMembers.email}) = ${email}`,
        recentInvite(),
      ),
    )
    .returning();
  if (!member)
    throw new Problem(
      403,
      "Use the invited email address and an unused invitation from the last seven days.",
    );
  await tx
    .update(users)
    .set({ activeHouseholdId: member.householdId })
    .where(eq(users.id, userId));
  return member.householdId;
}

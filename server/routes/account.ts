import { Router } from "express";
import { and, eq, inArray, or, sql } from "drizzle-orm";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { db } from "../db";
import {
  households,
  householdMembers as members,
  notifications,
  taskComments,
  tasks,
  templates,
  users,
  emailChallenges,
  privateUploads,
  type User,
} from "../../shared/schema";
import { families, family } from "../access";
import { Problem } from "../http";
import { isAuthenticated as auth, invalidate } from "../auth/authService";
import { cleanupUploads } from "../storage/supabaseStorage";

const router = Router();
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function unlinkMember(
  tx: Tx,
  home: string,
  user: string,
  membership: string,
) {
  await tx
    .update(users)
    .set({ activeHouseholdId: null })
    .where(and(eq(users.id, user), eq(users.activeHouseholdId, home)));
  await tx
    .update(users)
    .set({ calendarToken: null })
    .where(
      and(
        eq(users.id, user),
        sql`split_part(${users.calendarToken},'.',1)=${home}`,
      ),
    );
  await tx
    .delete(notifications)
    .where(
      and(
        eq(notifications.recipientId, user),
        eq(notifications.householdId, home),
      ),
    );
  await tx
    .update(tasks)
    .set({ assignee: null })
    .where(
      and(
        eq(tasks.householdId, home),
        inArray(tasks.assignee, [user, membership]),
      ),
    );
  await tx
    .delete(members)
    .where(and(eq(members.id, membership), eq(members.userId, user)));
}

router.post("/api/households/:id/leave", auth, async (req, res) => {
  const user = (req.user as User).id;
  const home = await family(user, req.params.id);
  if (home.ownerId === user)
    throw new Problem(409, "Owners cannot leave a household they own.");
  await db.transaction(async (tx) => {
    const [m] = await tx
      .select()
      .from(members)
      .where(and(eq(members.householdId, home.id), eq(members.userId, user)))
      .for("update");
    if (!m) throw new Problem(404, "Membership unavailable.");
    await unlinkMember(tx, home.id, user, m.id);
  });
  res.json({ success: true });
});

// Select portable fields explicitly. Never serialize credentials or signed image links.
router.get("/api/account/export", auth, async (req, res) => {
  const u = req.user as User;
  const homes = await families(u.id);
  const ids = homes.map((h) => h.id);
  const records = await db
    .select({
      id: tasks.id,
      household: tasks.householdId,
      title: tasks.title,
      type: tasks.taskType,
      notes: tasks.notes,
      date: tasks.date,
      start: tasks.startTime,
      duration: tasks.duration,
      status: tasks.status,
      completed: tasks.completedAt,
      assignee: tasks.assignee,
    })
    .from(tasks)
    .where(inArray(tasks.householdId, ids));
  const comments = await db
    .select({
      task: taskComments.taskId,
      content: taskComments.content,
      createdAt: taskComments.createdAt,
    })
    .from(taskComments)
    .where(
      and(
        eq(taskComments.authorId, u.id),
        inArray(taskComments.householdId, ids),
      ),
    );
  const routines = await db
    .select({ name: templates.name, tasks: templates.tasks })
    .from(templates)
    .where(
      and(eq(templates.ownerId, u.id), inArray(templates.householdId, ids)),
    );
  const safeRoutines = routines.map((r) => ({
    name: r.name,
    tasks: Array.isArray(r.tasks)
      ? r.tasks.map((t) => ({
          title: t?.title,
          type: t?.task_type ?? t?.taskType,
          time: t?.start_time ?? t?.startTime,
          duration: t?.duration,
          notes: t?.notes,
        }))
      : [],
  }));
  res
    .attachment("tend-records.json")
    .json({
      exportedAt: new Date(),
      profile: { email: u.email, firstName: u.firstName, lastName: u.lastName },
      households: homes.map(
        ({ id, name, babyName, babyBirthDate, permission }) => ({
          id,
          name,
          babyName,
          babyBirthDate,
          permission,
        }),
      ),
      records,
      comments,
      routines: safeRoutines,
    });
});

router.post("/api/account/delete", auth, async (req, res) => {
  const u = req.user as User;
  const data = z
    .object({
      password: z.string().min(1).max(512),
      confirmation: z.literal("DELETE"),
    })
    .parse(req.body);
  if (!u.passwordHash || !(await bcrypt.compare(data.password, u.passwordHash)))
    throw new Problem(400, "Incorrect password.");
  await db.transaction(async (tx) => {
    const [account] = await tx
      .select()
      .from(users)
      .where(eq(users.id, u.id))
      .for("update");
    if (!account || account.passwordHash !== u.passwordHash)
      throw new Problem(409, "Sign in again.");
    const owned = (
      await tx
        .select({ id: households.id })
        .from(households)
        .where(eq(households.ownerId, u.id))
        .for("update")
    ).map((h) => h.id);
    const joined = await tx
      .select()
      .from(members)
      .where(eq(members.userId, u.id));
    for (const m of joined) await unlinkMember(tx, m.householdId, u.id, m.id);
    await invalidate(tx, u.id);
    await tx
      .delete(emailChallenges)
      .where(eq(emailChallenges.email, account.email ?? ""));
    await tx
      .delete(notifications)
      .where(
        or(
          eq(notifications.actorId, u.id),
          eq(notifications.recipientId, u.id),
          inArray(notifications.householdId, owned),
        ),
      );
    await tx
      .delete(taskComments)
      .where(
        or(
          eq(taskComments.authorId, u.id),
          inArray(taskComments.householdId, owned),
        ),
      );
    await tx
      .delete(templates)
      .where(
        or(eq(templates.ownerId, u.id), inArray(templates.householdId, owned)),
      );
    await tx.delete(tasks).where(inArray(tasks.householdId, owned));
    await tx
      .update(tasks)
      .set({ createdBy: null })
      .where(eq(tasks.createdBy, u.id));
    await tx
      .delete(members)
      .where(
        or(
          inArray(members.householdId, owned),
          and(
            eq(members.status, "pending"),
            or(
              eq(members.invitedBy, u.id),
              sql`lower(${members.email})=lower(${account.email})`,
            ),
          ),
        ),
      );
    await tx
      .update(members)
      .set({ invitedBy: null })
      .where(eq(members.invitedBy, u.id));
    for (const home of owned) {
      await tx
        .update(users)
        .set({ calendarToken: null })
        .where(sql`split_part(${users.calendarToken},'.',1)=${home}`);
      await tx
        .update(users)
        .set({ activeHouseholdId: null })
        .where(eq(users.activeHouseholdId, home));
    }
    await tx
      .update(privateUploads)
      .set({ revoked: true, uploader: null })
      .where(
        or(
          eq(privateUploads.uploader, u.id),
          inArray(privateUploads.scope, [...owned, u.id]),
        ),
      );
    // Shared activity in other households stays, without this account's image attachments.
    await tx.execute(sql`UPDATE tasks t SET photo_url=NULL WHERE EXISTS (
      SELECT 1 FROM private_uploads p WHERE p.revoked AND t.photo_url=('private:'||p.key))`);
    await tx.execute(sql`UPDATE households h SET baby_photo_url=NULL WHERE EXISTS (
      SELECT 1 FROM private_uploads p WHERE p.revoked AND h.baby_photo_url=('private:'||p.key))`);
    await tx.execute(sql`UPDATE tasks t SET photos=coalesce((
      SELECT jsonb_agg(photo) FROM jsonb_array_elements(t.photos) photo
      WHERE NOT EXISTS (SELECT 1 FROM private_uploads p WHERE p.revoked AND
        coalesce(photo->>'objectPath',photo#>>'{}')=('private:'||p.key))
      ),'[]'::jsonb)
      WHERE jsonb_typeof(t.photos)='array' AND EXISTS (SELECT 1 FROM private_uploads p WHERE p.revoked AND
        (t.photos @> jsonb_build_array(jsonb_build_object('objectPath','private:'||p.key)) OR
         t.photos @> jsonb_build_array('private:'||p.key)))`);
    await tx.delete(households).where(inArray(households.id, owned));
    await tx.delete(users).where(eq(users.id, u.id));
  });
  await new Promise<void>((resolve) => req.session.destroy(() => resolve()));
  res.clearCookie("connect.sid").json({ success: true });
  void cleanupUploads().catch(() => console.warn("Photo cleanup will retry."));
});
export default router;

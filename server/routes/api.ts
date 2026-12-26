import { Router } from "express";
import { and, eq, desc, gte, lte, inArray, or, asc, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import {
  tasks,
  templates,
  householdMembers,
  notifications,
  taskComments,
  households,
  users,
  type Task,
  type User,
} from "../../shared/schema";
import { isAuthenticated as auth } from "../auth/authService";
import { date, fields, name, Problem } from "../http";
import { family, families } from "../access";
import { photoInput, withPhotos } from "../storage/supabaseStorage";
import members from "./members";
import calendar from "./calendar";

const router = Router();
router.use(members, calendar);
const id = z.string().min(1).max(128);
const taskFields = z.object({
  title: z.string().trim().min(1).max(300),
  taskType: id,
  date,
  startTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
    .nullable()
    .optional(),
  duration: z.coerce.number().int().min(0).max(10080).nullable().optional(),
  notes: z.string().max(12000).nullable().optional(),
  assignee: id.nullable().optional(),
  priority: id.optional(),
  starred: z.boolean().optional(),
  status: z
    .enum([
      "active",
      "upcoming",
      "pending",
      "completed",
      "skipped",
      "in_progress",
      "in-progress",
    ])
    .optional(),
  completedAt: z.coerce.date().nullable().optional(),
  photoUrl: z.string().nullable().optional(),
  photos: z
    .array(
      z.union([
        z.string(),
        z.object({
          objectPath: z.string(),
          capturedAt: z.string().max(50).optional(),
          caption: z.string().max(500).optional(),
        }),
      ]),
    )
    .max(15)
    .optional(),
});
const createFields = taskFields.extend({ householdId: id });
const taskIds = z
  .array(id)
  .min(1)
  .max(500)
  .refine((a) => new Set(a).size === a.length);
function changes<T extends Partial<z.infer<typeof taskFields>>>(
  data: T,
  scope: string,
) {
  if (data.status === "completed") data.completedAt ??= new Date();
  else if (data.status) data.completedAt = null;
  if (data.photoUrl !== undefined)
    data.photoUrl = photoInput(data.photoUrl, scope);
  if (data.photos)
    data.photos = data.photos.map((p) => {
      const item = typeof p === "string" ? { objectPath: p } : p;
      return { ...item, objectPath: photoInput(item.objectPath, scope)! };
    });
  return data;
}
async function accessible(userId: string, taskId: string, write = false) {
  const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId));
  if (!task?.householdId) throw new Problem(404, "Task unavailable.");
  await family(userId, task.householdId, write ? "write" : "read");
  return task;
}

async function notify(task: Task, actor: User, type: string, action: string) {
  if (!task.householdId) return;
  const actorName =
    [actor.firstName, actor.lastName].filter(Boolean).join(" ") ||
    "A caregiver";
  const joined = db
    .select({ id: householdMembers.userId })
    .from(householdMembers)
    .where(
      and(
        eq(householdMembers.householdId, task.householdId),
        eq(householdMembers.status, "joined"),
      ),
    );
  const owner = db
    .select({ id: households.ownerId })
    .from(households)
    .where(eq(households.id, task.householdId));
  const people = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.receivesNotifications, true),
        or(inArray(users.id, owner), inArray(users.id, joined)),
        sql`${users.id} <> ${actor.id}`,
      ),
    );
  if (people.length)
    await db.insert(notifications).values(
      people.map((p) => ({
        recipientId: p.id,
        householdId: task.householdId!,
        actorId: actor.id,
        actorName,
        type,
        taskId: task.id,
        taskType: task.taskType,
        taskTitle: task.title,
        message: actorName + " " + action + " " + task.title,
      })),
    );
}
function alert(task: Task, user: User, type: string, action: string) {
  return notify(task, user, type, action).catch(() =>
    console.warn("Notification delivery unavailable."),
  );
}
router.get("/api/tasks", auth, async (req: any, res) => {
  const list = await families(req.user.id);
  const {
    household_id: hid,
    date: day,
    date_gte: from,
    date_lte: to,
    sort,
    limit,
    status,
  } = req.query;
  const h = hid === undefined ? list[0] : list.find((x) => x.id === hid);
  if (!h && hid) throw new Problem(403, "Household unavailable.");
  if (!h) return res.json([]);
  const checks = [eq(tasks.householdId, h.id)];
  if (day) checks.push(eq(tasks.date, date.parse(day)));
  if (from) checks.push(gte(tasks.date, date.parse(from)));
  if (to) checks.push(lte(tasks.date, date.parse(to)));
  if (status)
    checks.push(
      inArray(
        tasks.status,
        z.array(id).max(5).parse(z.string().parse(status).split(",")),
      ),
    );
  const query = db
    .select()
    .from(tasks)
    .where(and(...checks))
    .orderBy(
      sort === "-created_date" ? desc(tasks.createdAt) : asc(tasks.date),
      tasks.startTime,
      tasks.id,
    );
  const rows = limit
    ? await query.limit(z.coerce.number().int().min(1).max(1000).parse(limit))
    : await query;
  res.json(await withPhotos(rows));
});

router.post("/api/tasks", auth, async (req: any, res) => {
  const data = createFields.parse(fields(req.body));
  await family(req.user.id, data.householdId, "write");
  const [task] = await db
    .insert(tasks)
    .values({ ...changes(data, data.householdId), createdBy: req.user.id })
    .returning();
  await alert(task, req.user, "task_created", "added");
  res.json(await withPhotos(task));
});

router.post(
  ["/api/tasks/bulk", "/api/tasks/apply-template"],
  auth,
  async (req: any, res) => {
    const input = z.array(z.unknown()).min(1).max(500).parse(req.body);
    const batch = input.map((t) => createFields.parse(fields(t)));
    const scope = batch[0].householdId;
    const applying = req.path.endsWith("apply-template");
    if (
      batch.some(
        (t) =>
          t.householdId !== scope || (applying && t.date !== batch[0].date),
      )
    )
      throw new Problem(400, "Use one household and one template date.");
    await family(req.user.id, scope, "write");
    const result = await db.transaction(async (tx) => {
      let rows = batch.map((t) => ({
        ...changes(t, scope),
        createdBy: req.user.id,
      }));
      if (applying) {
        // Serialize template retries and keep all existing activity, including completed logs.
        await tx
          .select({ id: households.id })
          .from(households)
          .where(eq(households.id, scope))
          .for("update");
        const existing = await tx
          .select()
          .from(tasks)
          .where(
            and(eq(tasks.householdId, scope), eq(tasks.date, batch[0].date)),
          );
        const key = (t: {
          taskType: string;
          title: string;
          startTime?: string | null;
        }) => JSON.stringify([t.taskType, t.title, t.startTime || ""]);
        const seen = new Set(existing.map(key));
        rows = rows
          .filter((t) => {
            if (seen.has(key(t))) return false;
            seen.add(key(t));
            return true;
          })
          .map((t) => ({
            ...t,
            status: "upcoming" as const,
            completedAt: null,
          }));
      }
      return rows.length ? tx.insert(tasks).values(rows).returning() : [];
    });
    res.json(await withPhotos(result));
  },
);

async function batch(userId: string, input: unknown) {
  const ids = taskIds.parse(input);
  const rows = await db.select().from(tasks).where(inArray(tasks.id, ids));
  const h = rows[0]?.householdId;
  if (!h || rows.length !== ids.length || rows.some((t) => t.householdId !== h))
    throw new Problem(403, "Choose accessible tasks from one household.");
  await family(userId, h, "write");
  return {
    rows,
    scope: h,
    where: and(eq(tasks.householdId, h), inArray(tasks.id, ids)),
  };
}
router.put("/api/tasks/batch-update", auth, async (req: any, res) => {
  const data = taskFields
    .pick({ status: true, assignee: true, date: true, completedAt: true })
    .partial()
    .parse(fields(req.body.data));
  const { scope, where } = await batch(req.user.id, req.body.ids);
  const rows = await db
    .update(tasks)
    .set({ ...changes(data, scope), updatedAt: new Date() })
    .where(where)
    .returning();
  res.json(await withPhotos(rows));
});
router.post("/api/tasks/batch-delete", auth, async (req: any, res) => {
  const { where } = await batch(req.user.id, req.body.ids);
  const result = await db.delete(tasks).where(where);
  res.json({ success: true, deleted: result.rowCount });
});
router.post("/api/tasks/batch-duplicate", auth, async (req: any, res) => {
  const target = date.parse(req.body.target_date);
  const { rows } = await batch(req.user.id, req.body.ids);
  const copies = await db
    .insert(tasks)
    .values(
      rows.map(({ id, createdAt, updatedAt, ...t }) => ({
        ...t,
        date: target,
        status: "upcoming",
        completedAt: null,
        createdBy: req.user.id,
        photoUrl: null,
        photos: [],
        starred: false,
      })),
    )
    .returning();
  res.json(copies);
});
router.put("/api/tasks/:id", auth, async (req: any, res) => {
  const t = await accessible(req.user.id, req.params.id, true);
  const raw = fields(req.body);
  if (raw.householdId !== undefined && raw.householdId !== t.householdId)
    throw new Problem(400, "Cannot transfer a task.");
  const data = changes(taskFields.partial().parse(raw), t.householdId!);
  const flags = z
    .object({
      expectedUpdatedAt: z.coerce.date().optional(),
      rebalance: z.boolean().optional(),
    })
    .parse(raw);
  const row = await db.transaction(async (tx) => {
    // Lock one household for a rebalance so two edits cannot interleave.
    if (flags.rebalance) {
      if (!data.assignee || (data.date && data.date !== t.date))
        throw new Problem(400, "Select an assignee for the current date.");
      await tx
        .select({ id: households.id })
        .from(households)
        .where(eq(households.id, t.householdId!))
        .for("update");
    }
    const [current] = await tx
      .select()
      .from(tasks)
      .where(eq(tasks.id, t.id))
      .for("update");
    if (!current) throw new Problem(404, "Task unavailable.");
    if (
      flags.expectedUpdatedAt &&
      +flags.expectedUpdatedAt !== current.updatedAt?.getTime()
    )
      throw new Problem(
        409,
        "Another caregiver changed this task. Reopen it before saving.",
      );
    const updatedAt = new Date(
      Math.max(Date.now(), (current.updatedAt?.getTime() || 0) + 1),
    );
    const [saved] = await tx
      .update(tasks)
      .set({ ...data, updatedAt })
      .where(eq(tasks.id, current.id))
      .returning();
    if (flags.rebalance) {
      const first = data.assignee === "parent-a" ? "parent-b" : "parent-a";
      const second = first === "parent-a" ? "parent-b" : "parent-a";
      await tx.execute(sql`WITH remaining AS (
        SELECT id, row_number() OVER(ORDER BY start_time ASC NULLS LAST,id) AS position
        FROM tasks WHERE household_id=${current.householdId} AND date=${current.date}
          AND id<>${current.id} AND status NOT IN ('completed','skipped')
      ) UPDATE tasks t SET assignee=CASE WHEN r.position%2=1 THEN ${first} ELSE ${second} END,
          updated_at=greatest(t.updated_at+interval '1 millisecond',now())
          FROM remaining r WHERE t.id=r.id AND t.status NOT IN ('completed','skipped')`);
    }
    return saved;
  });
  const done = data.status === "completed";
  await alert(
    row,
    req.user,
    done ? "task_completed" : "task_updated",
    done ? "completed" : "edited",
  );
  res.json(await withPhotos(row));
});
router.delete("/api/tasks/:id", auth, async (req: any, res) => {
  const t = await accessible(req.user.id, req.params.id, true);
  await db.delete(tasks).where(eq(tasks.id, t.id));
  await alert(t, req.user, "task_deleted", "removed");
  res.json({ success: true });
});

router.get("/api/templates", auth, async (req: any, res) => {
  const list = await families(req.user.id);
  const h =
    req.query.household_id === undefined
      ? list[0]
      : list.find((h) => h.id === req.query.household_id);
  if (!h) return res.json([]);
  const data = await db
    .select()
    .from(templates)
    .where(
      and(eq(templates.ownerId, req.user.id), eq(templates.householdId, h.id)),
    );
  res.json(
    req.query.is_system === undefined
      ? data
      : data.filter((t) => t.isSystem === (req.query.is_system === "true")),
  );
});
router.post("/api/templates", auth, async (req: any, res) => {
  const input = z
    .object({
      householdId: id.optional(),
      name,
      description: z.string().max(2000).optional(),
      category: id.optional(),
      tasks: z.array(z.record(z.string(), z.unknown())).min(1).max(500),
    })
    .parse(fields(req.body));
  const h = await family(req.user.id, input.householdId, "write");
  const [row] = await db
    .insert(templates)
    .values({ ...input, householdId: h.id, ownerId: req.user.id })
    .returning();
  res.json(row);
});

router.get("/api/notifications", auth, async (req: any, res) => {
  const h = (await families(req.user.id))[0];
  if (!h) return res.json([]);
  res.json(
    await db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.recipientId, req.user.id),
          eq(notifications.householdId, h.id),
        ),
      )
      .orderBy(desc(notifications.createdAt))
      .limit(50),
  );
});
router.get("/api/notifications/unread-count", auth, async (req: any, res) => {
  const h = (await families(req.user.id))[0];
  const count = h
    ? await db.$count(
        notifications,
        and(
          eq(notifications.recipientId, req.user.id),
          eq(notifications.householdId, h.id),
          eq(notifications.isRead, false),
        ),
      )
    : 0;
  res.json({ count });
});
router.put("/api/notifications/:id/read", auth, async (req: any, res) => {
  const h = await family(req.user.id);
  const [row] = await db
    .update(notifications)
    .set({ isRead: true })
    .where(
      and(
        eq(notifications.id, req.params.id),
        eq(notifications.recipientId, req.user.id),
        eq(notifications.householdId, h.id),
      ),
    )
    .returning();
  if (!row) throw new Problem(404, "Notification unavailable.");
  res.json(row);
});
router.put("/api/notifications/read-all", auth, async (req: any, res) => {
  const h = await family(req.user.id);
  await db
    .update(notifications)
    .set({ isRead: true })
    .where(
      and(
        eq(notifications.recipientId, req.user.id),
        eq(notifications.householdId, h.id),
      ),
    );
  res.json({ success: true });
});

router.get("/api/tasks/:taskId/comments", auth, async (req: any, res) => {
  const task = await accessible(req.user.id, req.params.taskId);
  res.json(
    await db
      .select()
      .from(taskComments)
      .where(
        and(
          eq(taskComments.taskId, task.id),
          eq(taskComments.householdId, task.householdId!),
        ),
      )
      .orderBy(taskComments.createdAt),
  );
});
router.post("/api/tasks/:taskId/comments", auth, async (req: any, res) => {
  const task = await accessible(req.user.id, req.params.taskId, true);
  const content = z.string().trim().min(1).max(3000).parse(req.body.content);
  const [comment] = await db
    .insert(taskComments)
    .values({
      content,
      taskId: task.id,
      householdId: task.householdId!,
      authorId: req.user.id,
      authorName:
        [req.user.firstName, req.user.lastName].filter(Boolean).join(" ") ||
        "A caregiver",
    })
    .returning();
  await alert(task, req.user, "task_comment", "commented on");
  res.json(comment);
});
router.delete("/api/comments/:commentId", auth, async (req: any, res) => {
  const [row] = await db
    .select()
    .from(taskComments)
    .where(
      and(
        eq(taskComments.id, req.params.commentId),
        eq(taskComments.authorId, req.user.id),
      ),
    );
  if (!row) throw new Problem(404, "Comment unavailable.");
  await accessible(req.user.id, row.taskId, true);
  await db.delete(taskComments).where(eq(taskComments.id, row.id));
  res.json({ success: true });
});
export default router;

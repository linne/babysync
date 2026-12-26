import { Router } from "express";
import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "../db";
import { tasks, users } from "../../shared/schema";
import { family, token } from "../access";
import { isAuthenticated as auth } from "../auth/authService";
import { Problem } from "../http";
import type { Response } from "express";

const router = Router();
const text = (s: string) =>
  s
    .replace(/\\/g, "\\\\")
    .replace(/[\r\n]+/g, "\\n")
    .replace(/[,;]/g, "\\$&");
const iso = (d: Date) => d.toISOString().slice(0, 19).replace(/[:-]/g, "");

// Times in Tend are local clock values. Emit floating calendar times, even on a UTC server.
async function feed(userId: string, res: Response, householdId?: string) {
  const h = await family(userId, householdId);
  const range = (days: number) =>
    new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
  const rows = await db
    .select()
    .from(tasks)
    .where(
      and(
        eq(tasks.householdId, h.id),
        gte(tasks.date, range(-30)),
        lte(tasks.date, range(90)),
      ),
    );
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Tend//Schedule//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:Tend",
  ];
  for (const t of rows) {
    if (t.status === "skipped") continue;
    const start = new Date(t.date + "T" + (t.startTime || "09:00") + ":00Z");
    if (!Number.isFinite(+start)) continue;
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + text(t.id) + "@tend.local",
      "DTSTAMP:" + iso(t.updatedAt || new Date()) + "Z",
      "DTSTART:" + iso(start),
      "DTEND:" + iso(new Date(+start + 60000 * (t.duration || 30))),
      "SUMMARY:" + text(t.title),
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR", "");
  res.type("text/calendar").send(lines.join("\r\n"));
}
router.get("/api/calendar", auth, async (req: any, res) =>
  feed(req.user.id, res),
);
router.post("/api/calendar/token", auth, async (req: any, res) => {
  const h = await family(req.user.id, req.body?.householdId);
  const prefix = h.id + ".";
  let key = req.user.calendarToken;
  if (!key?.startsWith(prefix) || req.body?.regenerate) {
    key = prefix + token();
    await db
      .update(users)
      .set({ calendarToken: key })
      .where(eq(users.id, req.user.id));
  }
  res.json({ token: key });
});
router.get("/api/calendar/feed/:key", async (req, res) => {
  const key = req.params.key.replace(/\.ics$/, "");
  if (!/^[\w-]+\.[a-f0-9]{64}$/.test(key))
    throw new Problem(404, "Calendar unavailable.");
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.calendarToken, key));
  if (!row) throw new Problem(404, "Calendar unavailable.");
  await feed(row.id, res, key.split(".")[0]);
});
export default router;

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import { sandbox } from "../scripts/sandbox";

let server: Server;
let base: string;
let store: Awaited<ReturnType<typeof sandbox>>;
const mail: string[] = [];
const password = "Synthetic-1234";
before(async () => {
  store = await sandbox();
  (await import("../server/mail")).useTestMailbox(async (letter) => {
    mail.push(letter.text);
  });
  const app = await (await import("../server/index")).createApp();
  await new Promise<void>((done) => {
    server = app.listen(0, "127.0.0.1", () => done());
  });
  base = "http://127.0.0.1:" + (server.address() as { port: number }).port;
  process.env.BASE_URL = base;
});
after(async () => {
  if (server) await new Promise<void>((done) => server.close(() => done()));
  if (store) await store.close();
});

function browser(mobile = false) {
  let cookie = "",
    bearer = "";
  return async (
    path: string,
    method = "GET",
    body?: unknown,
    expected = 200,
    headers: Record<string, string> = {},
  ) => {
    const res = await fetch(base + "/api/" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(mobile ? { "x-tend-client": "mobile" } : {}),
        ...(bearer ? { authorization: "Bearer " + bearer } : {}),
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!mobile && res.headers.has("set-cookie"))
      cookie = res.headers.get("set-cookie")!.split(";")[0];
    const content = await res.text();
    assert.equal(
      res.status,
      expected,
      method +
        " " +
        path.split("/")[0] +
        " " +
        (res.ok ? "" : content.slice(0, 100)),
    );
    const data = res.headers.get("content-type")?.includes("json")
      ? JSON.parse(content)
      : content;
    if (mobile && data.apiToken) bearer = data.apiToken;
    return data;
  };
}
const owner = browser(),
  other = browser(),
  guest = browser();
let home: string, taskId: string, otherHome: string;
const day = "2026-09-22";
const task = (title: string) => ({
  household_id: home,
  task_type: "nap",
  date: day,
  start_time: "13:00",
  title,
  duration: 40,
});
test("registration starts one household, with case-normalized login and no web token", async () => {
  const user = await owner("auth/register", "POST", {
    email: "Parent@EXAMPLE.org ",
    password,
    firstName: "Sky",
  });
  assert.equal(user.email, "parent@example.org");
  assert(!("apiToken" in user));
  home = (await owner("households"))[0].id;
  assert.equal(
    (await owner("households", "POST", { name: "My Family" })).id,
    home,
  );
  assert.equal((await owner("households")).length, 1);
  await other("auth/register", "POST", {
    email: "other@example.org",
    password,
  });
  otherHome = (await other("households"))[0].id;
  await owner("households/" + home, "PUT", {
    baby_name: "Kit",
    use_24h_format: true,
  });
  assert.equal((await owner("households"))[0].use24hFormat, true);
  await owner("auth/user", "PUT", { receives_notifications: false });
  assert.equal((await owner("auth/user")).receivesNotifications, false);
});
test("authorized schedule, owner comments, date ranges and calendar", async () => {
  const row = await owner("tasks", "POST", {
    ...task("Rest"),
    status: "completed",
  });
  taskId = row.id;
  assert(row.completedAt);
  await owner("tasks", "POST", { ...task("Tomorrow"), date: "2026-09-23" });
  const items = await owner("tasks?date_gte=" + day + "&date_lte=" + day);
  assert.deepEqual(
    items.map((r: any) => r.id),
    [taskId],
  );
  await owner("tasks/" + taskId + "/comments", "POST", {
    content: "Fictional note",
  });
  assert.equal((await owner("tasks/" + taskId + "/comments")).length, 1);
  const key = (await owner("calendar/token", "POST")).token;
  assert.match(await browser()("calendar/feed/" + key), /BEGIN:VCALENDAR/);
  await owner("calendar/token", "POST", { regenerate: true });
  await browser()("calendar/feed/" + key, "GET", undefined, 404);
});
test("scope, required fields, preferences and batch timestamps", async () => {
  assert.deepEqual(await other("tasks"), []);
  await other("tasks", "POST", task("Different household"), 403);
  await other("tasks/" + taskId + "/comments", "GET", undefined, 403);
  await owner("tasks/" + taskId, "PUT", { household_id: otherHome }, 400);
  await owner("tasks", "POST", { title: "Missing fields" }, 400);
  const row = await owner("tasks", "POST", task("Bath"));
  const [update] = await owner("tasks/batch-update", "PUT", {
    ids: [row.id],
    data: { status: "completed", completed_at: "2026-09-22T13:41:00Z" },
  });
  assert.equal(update.completedAt, "2026-09-22T13:41:00.000Z");
  const [copy] = await owner("tasks/batch-duplicate", "POST", {
    ids: [row.id],
    target_date: "2026-09-24",
  });
  assert.equal(copy.status, "upcoming");
  assert.equal(copy.completedAt, null);
  await other("tasks/batch-delete", "POST", { ids: [copy.id] }, 403);
});
test("failed template, retry and concurrent applications preserve logs and comments", async () => {
  const before = (await owner("tasks")).length;
  const plan = [task("New item"), task("Rest")];
  await owner(
    "tasks/apply-template",
    "POST",
    [...plan, { ...task("Broken"), date: "2026-02-31" }],
    400,
  );
  assert.equal((await owner("tasks")).length, before);
  await Promise.all([
    owner("tasks/apply-template", "POST", plan),
    owner("tasks/apply-template", "POST", plan),
  ]);
  const rows = await owner("tasks");
  assert.equal(rows.length, before + 1);
  assert.equal(rows.find((r: any) => r.id === taskId).status, "completed");
  assert.equal((await owner("tasks/" + taskId + "/comments")).length, 1);
});
test("guest invitation requires an explicit single-use link and can be revoked", async () => {
  const email = "visitor@example.org";
  const member = await owner("household-members", "POST", {
    email,
    permission: "guest",
    display_name: "Visitor",
  });
  assert.equal(member.permission, "guest");
  assert(!("inviteToken" in member));
  const path = mail.at(-1)!.split("/invite/")[1];
  assert.deepEqual(Object.keys(await guest("invite/" + path)).sort(), [
    "role",
    "status",
  ]);
  await guest("auth/register", "POST", { email, password });
  assert.equal((await guest("households")).length, 1);
  await other("invite/" + path + "/accept", "POST", {}, 403);
  await guest("invite/" + path + "/accept", "POST", {});
  await guest("invite/" + path + "/accept", "POST", {}, 403);
  assert.equal((await guest("households"))[0].id, home);
  assert((await guest("tasks")).length > 0);
  await guest("tasks/" + taskId, "PUT", { starred: true }, 403);
  await guest(
    "tasks/" + taskId + "/comments",
    "POST",
    { content: "Hello" },
    403,
  );
  await guest("tasks/bulk", "POST", [task("Guest")], 403);
  await guest("households/" + home, "PUT", { name: "Updated" }, 403);
  await owner("household-members/" + member.id, "DELETE");
  await guest("tasks?household_id=" + home, "GET", undefined, 403);
  assert.deepEqual(await guest("tasks"), []);
});
test("invite through registration creates no extra family, invalid signups roll back", async () => {
  const email = "care@example.org";
  await owner("household-members", "POST", {
    email,
    displayName: "Lee",
    permission: "user",
  });
  const inviteToken = mail.at(-1)!.split("/invite/")[1];
  const a = browser();
  await a(
    "auth/register",
    "POST",
    { email: "mistake@example.org", password, inviteToken },
    403,
  );
  await a("auth/register", "POST", { email, password, inviteToken });
  assert.deepEqual(
    (await a("households")).map((h: any) => h.id),
    [home],
  );
  await a("tasks/" + taskId + "/comments", "POST", { content: "Second note" });
  assert.equal((await owner("tasks/" + taskId + "/comments")).length, 2);
  assert.equal((await owner("notifications/unread-count")).count, 0);
});
test("uploads fail closed and private responses cannot be cached", async () => {
  const photo = { name: "example.jpg", size: 4096, contentType: "image/jpeg" };
  await browser()("uploads/request-url", "POST", photo, 401);
  await owner("uploads/request-url", "POST", photo, 503);
  await owner(
    "uploads/request-url",
    "POST",
    { ...photo, contentType: "text/html" },
    400,
  );
  await owner(
    "auth/update-profile",
    "POST",
    { profile_picture_url: "https://example.org/avatar.jpg" },
    400,
  );
  await owner("auth/user", "GET", undefined, 403, {
    origin: "https://example.org",
  });
  const res = await fetch(base + "/api/auth/user");
  assert.match(res.headers.get("cache-control")!, /no-store/);
});
test("reset consumes once, revokes browser and native access, logout persists", async () => {
  const mobile = browser(true);
  const email = "parent@example.org";
  await mobile("auth/login", "POST", { email, password });
  assert.equal((await mobile("auth/user")).email, email);
  await owner("auth/forgot-password", "POST", { email });
  const token = mail.at(-1)!.split("?token=")[1];
  const newPassword = "Different-12345";
  await other("auth/reset-password", "POST", { token, password: newPassword });
  await other("auth/reset-password", "POST", { token, password }, 400);
  await owner("auth/user", "GET", undefined, 401);
  await mobile("auth/user", "GET", undefined, 401);
  await owner("auth/login", "POST", { email, password: newPassword });
  await owner("auth/logout", "POST");
  await owner("auth/user", "GET", undefined, 401);
});

test("a non-owner database client granted read access sees no family records", async () => {
  const client = await store.pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("CREATE ROLE preview_reader");
    await client.query(
      "GRANT SELECT ON ALL TABLES IN SCHEMA public TO preview_reader",
    );
    const tables = [
      "users",
      "tasks",
      "households",
      "sessions",
      "household_members",
      "task_comments",
      "templates",
      "notifications",
      "email_challenges",
      "mobile_sessions",
      "private_uploads",
    ];
    assert.ok((await client.query("SELECT id FROM users")).rows.length > 0);
    await client.query("SET LOCAL ROLE preview_reader");
    for (const table of tables) {
      assert.equal(
        (await client.query("SELECT 1 FROM " + table)).rowCount,
        0,
        table,
      );
    }
  } finally {
    await client.query("ROLLBACK");
    client.release();
  }
});

test("email verification binds one code to one inbox and mobile sessions revoke independently", async () => {
  process.env.REQUIRE_VERIFICATION = "1";
  try {
    const phone = browser(true),
      tablet = browser(true),
      web = browser();
    const input = { email: "devices@example.org", password };
    const challenge = await phone("auth/register", "POST", input, 202);
    assert.equal(challenge.verificationRequired, true);
    assert.ok(!challenge.apiToken);
    const verificationCode = mail.at(-1)!.match(/\b\d{8}\b/)![0];
    await phone(
      "auth/register",
      "POST",
      { ...input, verificationCode: "00000000" },
      400,
    );
    await phone(
      "auth/register",
      "POST",
      { email: "unused@example.org", password, verificationCode },
      400,
    );
    assert.equal(
      (
        await store.pool.query("SELECT id FROM users WHERE email=$1", [
          input.email,
        ])
      ).rowCount,
      0,
    );
    await phone("auth/register", "POST", { ...input, verificationCode });
    assert.equal(
      (
        await store.pool.query(
          "SELECT email FROM email_challenges WHERE email=$1",
          [input.email],
        )
      ).rowCount,
      0,
    );
    await tablet("auth/login", "POST", input);
    await web("auth/login", "POST", input);
    await phone("auth/user");
    await phone("auth/logout", "POST");
    await phone("auth/user", "GET", undefined, 401);
    await tablet("auth/user");
    await web("auth/change-password", "POST", {
      currentPassword: password,
      newPassword: "Different-12345",
    });
    await tablet("auth/user", "GET", undefined, 401);
    await web("auth/user", "GET", undefined, 401);
  } finally {
    delete process.env.REQUIRE_VERIFICATION;
  }
});

test("members leave safely and deleting an owner removes only owned households", async () => {
  const a = browser(),
    b = browser(),
    phone = browser(true);
  const first = { email: "owner-remove@example.org", password };
  const second = { email: "joined-remove@example.org", password };
  await a("auth/register", "POST", first);
  await b("auth/register", "POST", second);
  await phone("auth/login", "POST", first);
  const home = (await a("households"))[0].id;
  const other = (await b("households"))[0].id;
  const invite = async () => {
    await a("household-members", "POST", {
      householdId: home,
      email: second.email,
      displayName: "Visitor",
    });
    await b("invite/" + mail.at(-1)!.split("/invite/")[1] + "/accept", "POST");
  };
  await invite();
  const key = (await b("calendar/token", "POST")).token;
  await b("households/" + home + "/leave", "POST");
  await browser()("calendar/feed/" + key, "GET", undefined, 404);
  await b("tasks?household_id=" + home, "GET", undefined, 403);
  await a("households/" + home + "/leave", "POST", undefined, 409);
  await invite();
  const record = await a("tasks", "POST", {
    title: "Shared task",
    taskType: "nap",
    date: "2026-01-01",
    householdId: home,
  });
  await b("tasks/" + record.id + "/comments", "POST", {
    content: "Sample comment",
  });
  const data = await a("account/export");
  assert.equal(data.records[0].title, "Shared task");
  assert.doesNotMatch(
    JSON.stringify(data),
    /passwordHash|apiToken|calendarToken|inviteToken|private:/,
  );
  await a("account/delete", "POST", { password, confirmation: "NO" }, 400);
  await a(
    "account/delete",
    "POST",
    { password: "bad", confirmation: "DELETE" },
    400,
  );
  await a("account/delete", "POST", { password, confirmation: "DELETE" });
  await phone("auth/user", "GET", undefined, 401);
  await a("auth/user", "GET", undefined, 401);
  assert.deepEqual(
    (await b("households")).map((h: any) => h.id),
    [other],
  );
  assert.equal(
    (
      await store.pool.query("select id from tasks where household_id=$1", [
        home,
      ])
    ).rowCount,
    0,
  );
  assert.equal(
    (
      await store.pool.query("select id from users where email=$1", [
        first.email,
      ])
    ).rowCount,
    0,
  );
  await b("account/delete", "POST", { password, confirmation: "DELETE" });
});

test("stale edits cannot overwrite another caregiver or partially rebalance a day", async () => {
  const a = browser();
  await a("auth/register", "POST", {
    email: "collaboration@example.org",
    password,
  });
  const household_id = (await a("households"))[0].id;
  const create = (title: string, status = "upcoming") =>
    a("tasks", "POST", {
      ...task(title),
      household_id,
      status,
      assignee: "parent-a",
    });
  const one = await create("First"),
    two = await create("Second"),
    finished = await create("Finished", "completed");
  const edited = await a("tasks/" + one.id, "PUT", {
    notes: "Fresh",
    expected_updated_at: one.updatedAt,
  });
  await a(
    "tasks/" + one.id,
    "PUT",
    {
      notes: "Stale",
      assignee: "parent-a",
      rebalance: true,
      expected_updated_at: one.updatedAt,
    },
    409,
  );
  const rows = await a("tasks");
  assert.equal(rows.find((r: any) => r.id === two.id).assignee, "parent-a");
  await a("tasks/" + one.id, "PUT", {
    assignee: "parent-a",
    rebalance: true,
    expected_updated_at: edited.updatedAt,
  });
  const saved = await a("tasks");
  assert.equal(saved.find((r: any) => r.id === one.id).notes, "Fresh");
  assert.equal(saved.find((r: any) => r.id === two.id).assignee, "parent-b");
  assert.equal(
    saved.find((r: any) => r.id === finished.id).assignee,
    "parent-a",
  );
});

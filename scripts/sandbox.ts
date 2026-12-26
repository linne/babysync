import EmbeddedPostgres from "embedded-postgres";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export async function availablePort() {
  const socket = createServer();
  await new Promise<void>((done, fail) =>
    socket.once("error", fail).listen(0, "127.0.0.1", done),
  );
  const { port } = socket.address() as { port: number };
  await new Promise<void>((done) => socket.close(() => done()));
  return port;
}

// Never connect to the operator's own database or email/storage provider.
export async function sandbox() {
  for (const k of [
    "SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
    "MAIL_FROM",
    "RESEND_API_KEY",
    "TRUST_PROXY",
    "REQUIRE_VERIFICATION",
    "OPERATOR_NAME",
    "SUPPORT_EMAIL",
    "RETENTION_NOTICE",
    "PGHOST",
    "PGPORT",
    "PGSSLMODE",
    "PGOPTIONS",
    "PGSERVICE",
    "PGPASSWORD",
  ])
    delete process.env[k];
  process.env.NODE_ENV = "test";
  process.env.SESSION_SECRET = randomBytes(48).toString("hex");
  const password = randomBytes(24).toString("hex");
  const port = await availablePort();
  const tmp = await mkdtemp(join(tmpdir(), "tend-"));
  const pg = new EmbeddedPostgres({
    port,
    password,
    user: "postgres",
    authMethod: "scram-sha-256",
    databaseDir: join(tmp, "data"),
    autoRehydrateSymlinks: true,
    postgresFlags: ["-h", "127.0.0.1", "-k", ""],
    initdbFlags: ["--locale=C", "--encoding=UTF8"],
    onLog: () => {},
  });
  process.env.DATABASE_URL = `postgresql://postgres:${password}@127.0.0.1:${port}/postgres`;
  await pg.initialise();
  await pg.start();
  const { pool } = await import("../server/db");
  async function close() {
    await pool.end();
    await pg.stop();
    await rm(tmp, { recursive: true, force: true });
  }
  try {
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const { db } = await import("../server/db");
    await migrate(db, { migrationsFolder: "drizzle" });
    // A second boot should use the journal instead of replaying DDL.
    await migrate(db, { migrationsFolder: "drizzle" });
    return { pool, close };
  } catch (e) {
    await close();
    throw e;
  }
}

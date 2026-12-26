import { createServer } from "node:http";
import { once } from "node:events";
import assert from "node:assert/strict";
import test from "node:test";
import { sandbox } from "../scripts/sandbox";

test("storage refuses a public bucket, signs private photos, and retries orphan cleanup without deleting linked images", async () => {
  const { pool, close } = await sandbox();
  const removed: string[] = [];
  let isPublic = true,
    offline = false,
    readTTL = 0;
  const service = createServer(async (req, res) => {
    res.setHeader("Content-Type", "application/json");
    const path = req.url || "";
    let raw = "";
    for await (const part of req) raw += part;
    const data = raw ? JSON.parse(raw) : {};
    if (path.includes("/bucket/"))
      return res.end(
        JSON.stringify({
          public: isPublic,
          file_size_limit: 8388608,
          allowed_mime_types: ["image/jpeg"],
        }),
      );
    if (path.includes("/upload/sign/"))
      return res.end(
        JSON.stringify({ url: "/object/upload/sign/test?token=example" }),
      );
    if (path.includes("/object/sign/")) {
      readTTL = data.expiresIn;
      return res.end(
        JSON.stringify(
          data.paths.map((key: string) => ({
            path: key,
            signedURL: "/object/sign/tend-private/" + key + "?token=example",
          })),
        ),
      );
    }
    if (req.method === "DELETE") {
      if (offline) {
        res.statusCode = 400;
        return res.end(JSON.stringify({ message: "Temporary test error" }));
      }
      removed.push(...data.prefixes);
      return res.end("[]");
    }
    res.statusCode = 404;
    res.end("{}");
  });
  service.listen(0, "127.0.0.1");
  await once(service, "listening");
  process.env.SUPABASE_URL =
    "http://127.0.0.1:" + (service.address() as { port: number }).port;
  process.env.SUPABASE_SERVICE_ROLE_KEY = "local-integration-test-only";
  process.env.SUPABASE_PRIVATE_BUCKET = "tend-private";
  try {
    const { getUploadUrl, withPhotos, cleanupUploads, photoInput } =
      await import("../server/storage/supabaseStorage");
    await assert.rejects(
      () => getUploadUrl("house", "alice", "image/jpeg", 120),
      /private bucket/,
    );
    isPublic = false;
    const attached = await getUploadUrl("house", "alice", "image/jpeg", 120);
    const abandoned = await getUploadUrl("house", "alice", "image/jpeg", 120);
    assert.throws(() => photoInput(attached.objectPath, "other"));
    assert.throws(() => photoInput("https://example.invalid/a.jpg", "house"));
    const resolved = await withPhotos({ photoUrl: attached.objectPath });
    assert.equal(readTTL, 1800);
    assert.equal(photoInput(resolved.photoUrl, "house"), attached.objectPath);
    await pool.query(
      "INSERT INTO households(id,owner_id,baby_photo_url) VALUES ($1,$2,$3)",
      ["house", "alice", attached.objectPath],
    );
    assert.equal(await cleanupUploads(), 0);
    await pool.query(
      "UPDATE private_uploads SET created_at=now()-interval '26 hours'",
    );
    offline = true;
    await assert.rejects(cleanupUploads, /Retry photo cleanup/);
    assert.equal(
      (await pool.query("SELECT 1 FROM private_uploads")).rowCount,
      2,
    );
    offline = false;
    assert.equal(await cleanupUploads(), 1);
    assert.deepEqual(removed, [abandoned.objectPath.slice(8)]);
    await pool.query("UPDATE private_uploads SET revoked=true");
    assert.equal(
      (await withPhotos({ photoUrl: attached.objectPath })).photoUrl,
      null,
    );
    assert.equal(await cleanupUploads(), 1);
    assert.equal(
      (await pool.query("SELECT 1 FROM private_uploads")).rowCount,
      0,
    );
  } finally {
    service.close();
    service.closeAllConnections();
    await close();
  }
});

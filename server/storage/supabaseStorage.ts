import { db } from "../db";
import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { privateUploads } from "../../shared/schema";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { Problem } from "../http";

const bucket = () => process.env.SUPABASE_PRIVATE_BUCKET || "tend-private";
const valid = /^[a-zA-Z0-9_-]+\/[0-9a-f-]{36}\.(jpg|png|webp|heic)$/;
const marker = "private:";
const types: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};
const limit = 8 * 1024 * 1024;

async function storage() {
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
  if (!url || !key)
    throw new Problem(503, "Private photo storage is not configured.");
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.storage.getBucket(bucket());
  if (
    error ||
    !data ||
    data.public ||
    !data.file_size_limit ||
    data.file_size_limit > limit ||
    !data.allowed_mime_types?.length ||
    data.allowed_mime_types.some((t) => !Object.hasOwn(types, t))
  )
    throw new Problem(
      503,
      "Check private bucket visibility, size and image type restrictions.",
    );
  return client.storage.from(bucket());
}

export async function getUploadUrl(
  scope: string,
  uploader: string,
  contentType: string,
  size?: number,
) {
  if (
    !Object.hasOwn(types, contentType) ||
    (size !== undefined &&
      (!Number.isSafeInteger(size) || size < 0 || size > limit))
  )
    throw new Problem(
      400,
      "Choose a JPEG, PNG, WebP or HEIC image up to 8 MB.",
    );
  const key = scope + "/" + randomUUID() + "." + types[contentType];
  if (!valid.test(key)) throw new Problem(400, "Invalid upload location.");
  const { data, error } = await (
    await storage()
  ).createSignedUploadUrl(key, { upsert: false });
  if (error || !data) throw new Problem(502, "Could not prepare photo upload.");
  await db.insert(privateUploads).values({ key, scope, uploader });
  return { uploadURL: data.signedUrl, objectPath: marker + key };
}

// Persist only a key under the current household (or the user's profile directory).
// A client may send an existing signed URL back while editing a photo collection.
export function photoInput(value: unknown, scope: string) {
  if (value == null || value === "") return null;
  if (typeof value === "string") {
    const prefix =
      process.env.SUPABASE_URL + "/storage/v1/object/sign/" + bucket() + "/";
    const key = value.startsWith(marker)
      ? value.slice(marker.length)
      : value.startsWith(prefix)
        ? value.slice(prefix.length).split("?")[0]
        : "";
    if (key.startsWith(scope + "/") && valid.test(key)) return marker + key;
  }
  throw new Problem(400, "Choose an image uploaded for this household.");
}

// Call only on rows that were already authorized. Never resolve URLs inside notes.
export async function withPhotos<T>(value: T): Promise<T> {
  const output = structuredClone(value);
  const slots: { record: Record<string, any>; field: string; key: string }[] =
    [];
  function add(record: Record<string, any>, field: string) {
    const v = record[field];
    if (typeof v !== "string") return;
    const key = v.slice(marker.length);
    record[field] = null; // fail closed, including legacy public URLs
    if (v.startsWith(marker) && valid.test(key))
      slots.push({ record, field, key });
  }
  for (const row of (Array.isArray(output) ? output : [output]) as Record<
    string,
    any
  >[]) {
    for (const field of [
      "babyPhotoUrl",
      "profileImageUrl",
      "profilePictureUrl",
      "photoUrl",
    ])
      add(row, field);
    if (Array.isArray(row.photos)) {
      row.photos = row.photos.map((photo: any) =>
        typeof photo === "string" ? { objectPath: photo } : photo,
      );
      for (const photo of row.photos)
        if (photo && typeof photo === "object") add(photo, "objectPath");
    } else if (row.photos) row.photos = [];
  }
  if (slots.length) {
    try {
      const store = await storage();
      const keys = (
        await db
          .select({ key: privateUploads.key })
          .from(privateUploads)
          .where(
            and(
              inArray(
                privateUploads.key,
                Array.from(new Set(slots.map((s) => s.key))),
              ),
              eq(privateUploads.revoked, false),
            ),
          )
      ).map((r) => r.key);
      for (let i = 0; i < keys.length; i += 100) {
        const { data } = await store.createSignedUrls(
          keys.slice(i, i + 100),
          1800,
        );
        const urls = new Map(data?.map((item) => [item.path, item.signedUrl]));
        for (const s of slots)
          if (urls.has(s.key)) s.record[s.field] = urls.get(s.key);
      }
    } catch {
      console.warn("Private photos unavailable.");
    }
  }
  return output;
}

// Bounded retry queue. Ignore objects that Tend did not issue. Allow time to attach new uploads.
export async function cleanupUploads() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)
    return 0;
  const pending = await db.execute<{
    key: string;
  }>(sql`SELECT p.key FROM private_uploads p
    WHERE p.revoked OR (p.created_at < now()-interval '24 hours'
    AND NOT EXISTS (SELECT 1 FROM users WHERE profile_image_url=('private:'||p.key))
    AND NOT EXISTS (SELECT 1 FROM households WHERE baby_photo_url=('private:'||p.key))
    AND NOT EXISTS (SELECT 1 FROM tasks WHERE photo_url=('private:'||p.key)
      OR photos @> jsonb_build_array(jsonb_build_object('objectPath','private:'||p.key))
      OR photos @> jsonb_build_array('private:'||p.key)))
    ORDER BY p.created_at LIMIT 100`);
  const keys = pending.rows.map((r) => r.key).filter((k) => valid.test(k));
  if (!keys.length) return 0;
  const store = await storage();
  const { error } = await store.remove(keys);
  if (error) throw new Error("Retry photo cleanup");
  // A previously issued upload URL can still be used for a short time after revocation.
  await db
    .delete(privateUploads)
    .where(
      and(
        inArray(privateUploads.key, keys),
        lt(privateUploads.createdAt, new Date(Date.now() - 3 * 3600000)),
      ),
    );
  return keys.length;
}

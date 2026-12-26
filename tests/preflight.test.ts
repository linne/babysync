import assert from "node:assert/strict";
import { test } from "node:test";
import { reviewSettings } from "../scripts/preflight";

test("hosted configuration rejects placeholders and detects a mobile origin mismatch", () => {
  const issues = reviewSettings(
    {
      BASE_URL: "https://example.invalid",
      SESSION_SECRET: "x".repeat(42),
      SUPABASE_URL: "https://example.invalid",
    },
    true,
  );
  for (const key of [
    "OPERATOR_NAME",
    "SUPPORT_EMAIL",
    "BASE_URL",
    "SESSION_SECRET",
    "MAIL_FROM",
    "EXPO_PUBLIC_API_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
  ])
    assert.ok(issues.includes(key));
  const mismatch = reviewSettings(
    {
      BASE_URL: "https://service.test",
      EXPO_PUBLIC_API_URL: "https://other.test",
    },
    true,
  );
  assert.ok(mismatch.includes("EXPO_PUBLIC_API_URL"));
});

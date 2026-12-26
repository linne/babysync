import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { z } from "zod";

// This check never prints field values or contacts providers.
export function reviewSettings(
  env: Record<string, string | undefined>,
  includeMobile: boolean,
) {
  const issues: string[] = [];
  const valid = (name: string, rule: (value: string) => boolean) => {
    const v = env[name]?.trim();
    if (!v || !rule(v)) issues.push(name);
  };
  const https = (s: string) => {
    try {
      const u = new URL(s);
      return (
        u.protocol === "https:" &&
        s === u.origin &&
        !/(^localhost$|^127\.|\.invalid$|\.example$|(^|\.)example\.(com|org|net)$)/i.test(
          u.hostname,
        )
      );
    } catch {
      return false;
    }
  };
  valid("BASE_URL", https);
  valid("SESSION_SECRET", (v) => v.length >= 32 && new Set(v).size > 10);
  valid(
    "DATABASE_URL",
    (v) => /^postgres(ql)?:\/\//.test(v) && !v.includes("@127.0.0.1:5432/tend"),
  );
  valid("OPERATOR_NAME", (v) => v.length >= 2);
  valid(
    "SUPPORT_EMAIL",
    (v) => z.email().safeParse(v).success && !/@example\./.test(v),
  );
  valid("RETENTION_NOTICE", (v) => v.length > 10);
  valid("RESEND_API_KEY", (v) => v.length >= 12);
  valid(
    "MAIL_FROM",
    (v) => z.email().safeParse(v.match(/<(.+)>/)?.[1] || v).success,
  );
  if (env.SUPABASE_URL || env.SUPABASE_SERVICE_ROLE_KEY) {
    valid("SUPABASE_URL", https);
    valid("SUPABASE_SERVICE_ROLE_KEY", (v) => v.length >= 20);
    valid("SUPABASE_PRIVATE_BUCKET", (v) => /^[A-Za-z0-9_-]+$/.test(v));
  }
  if (includeMobile)
    valid("EXPO_PUBLIC_API_URL", (v) => https(v) && v === env.BASE_URL);
  return issues;
}

if (process.argv[1]?.endsWith("preflight.ts")) {
  const mobile = process.argv.includes("--mobile");
  const env = { ...process.env };
  if (mobile && !env.EXPO_PUBLIC_API_URL && existsSync("mobile/.env")) {
    env.EXPO_PUBLIC_API_URL = parseEnv(
      readFileSync("mobile/.env", "utf8"),
    ).EXPO_PUBLIC_API_URL;
  }
  const issues = reviewSettings(env, mobile);
  if (issues.length) {
    console.error("Missing or invalid hosted settings — " + issues.join(", "));
    process.exitCode = 1;
  } else
    console.log(
      "Configuration format passed. Verify real delivery, backups and devices separately.",
    );
}

import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { access } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { sandbox, availablePort } from "../scripts/sandbox";

const built = await Promise.all(
  ["build/server.js", "dist/index.html"].map((file) => access(file)),
).then(
  () => true,
  () => false,
);

test(
  "compiled server serves the web app and sets a secure proxy session",
  {
    skip: built
      ? false
      : "Run npm run build to include the compiled server check",
    timeout: 30000,
  },
  async () => {
    const { close, pool } = await sandbox();
    const { default: bcrypt } = await import("bcryptjs");
    await pool.query(
      "INSERT INTO users(email,password_hash,verified_at) VALUES($1,$2,now())",
      ["proxy@example.org", await bcrypt.hash("Fictional-1234", 8)],
    );
    const port = await availablePort();
    const origin = "https://preview.example.invalid";
    const local = "http://127.0.0.1:" + port;
    const child = spawn(process.execPath, ["build/server.js"], {
      env: {
        ...process.env,
        NODE_ENV: "production",
        TRUST_PROXY: "1",
        HOST: "127.0.0.1",
        PORT: String(port),
        BASE_URL: origin,
      },
      stdio: ["ignore", "ignore", "inherit"],
    });
    try {
      let up = false;
      for (let i = 0; i < 100 && child.exitCode === null; i++) {
        if (
          await fetch(local + "/health").then(
            (r) => r.ok,
            () => false,
          )
        ) {
          up = true;
          break;
        }
        await delay(75);
      }
      assert.ok(up, "server should accept local requests");
      const html = await fetch(local + "/today");
      assert.match(await html.text(), /<title>Tend<\/title>/);
      assert.ok(html.headers.get("content-security-policy"));
      const response = await fetch(local + "/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: origin,
          "X-Forwarded-Proto": "https",
        },
        body: JSON.stringify({
          email: "proxy@example.org",
          password: "Fictional-1234",
        }),
      });
      assert.equal(response.status, 200);
      const cookie = response.headers.get("set-cookie") || "";
      for (const flag of ["HttpOnly", "Secure", "SameSite=Lax"])
        assert.ok(cookie.includes(flag), flag);
      const user = await fetch(local + "/api/auth/user", {
        headers: { Cookie: cookie.split(";")[0], "X-Forwarded-Proto": "https" },
      });
      assert.equal(user.status, 200);
      assert.equal((await user.json()).email, "proxy@example.org");
    } finally {
      if (child.exitCode === null && child.signalCode === null) {
        const exit = once(child, "exit");
        child.kill("SIGTERM");
        await exit;
      }
      await close();
    }
  },
);

import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { build } from "esbuild";
import { sandbox } from "../scripts/sandbox";

// Exercise the shipping mobile HTTP client against Express. Only the device's secure store
// is replaced, so this test can run on a normal Node CI machine.
async function mobileClient(origin: string) {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      contents:
        'export * from "./mobile/src/api/client"; export {setToken} from "expo-secure-store";',
    },
    bundle: true,
    write: false,
    platform: "node",
    format: "esm",
    define: {
      "process.env.EXPO_PUBLIC_API_URL": JSON.stringify(origin),
      __DEV__: "true",
    },
    plugins: [
      {
        name: "memory-keychain",
        setup(builder) {
          builder.onResolve({ filter: /^expo-secure-store$/ }, () => ({
            path: "test",
            namespace: "keychain",
          }));
          builder.onLoad({ filter: /.*/, namespace: "keychain" }, () => ({
            contents:
              "export let value=null;export async function getItemAsync(){return value;}export async function deleteItemAsync(){value=null;}export function setToken(token){value=token;}",
          }));
        },
      },
    ],
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(bundle.outputFiles[0].contents).toString("base64")
  );
}

test("mobile registration verifies a real server challenge before creating household records", async () => {
  const { close } = await sandbox();
  process.env.REQUIRE_VERIFICATION = "1";
  let message = "";
  (await import("../server/mail")).useTestMailbox(async (letter) => {
    message = letter.text;
  });
  const app = await (await import("../server/index")).createApp();
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const base =
      "http://127.0.0.1:" + (server.address() as { port: number }).port;
    process.env.BASE_URL = base;
    const client = await mobileClient(base);
    const email = "device@example.org",
      password = "Fictional-1234";
    const pending = await client.api.auth.register(
      email,
      password,
      "Sky",
      "Test",
    );
    assert.ok(pending.verificationRequired);
    await assert.rejects(client.api.auth.getUser(), /sign in/i);
    const code = message.match(/\b\d{8}\b/)![0];
    const user = await client.api.auth.register(
      email,
      password,
      "Sky",
      "Test",
      code,
    );
    assert.equal(user.email, email);
    assert.ok(user.apiToken);
    client.setToken(user.apiToken);
    const household = (await client.api.households.list())[0];
    const task = await client.api.tasks.create({
      title: "Pack a bag",
      date: "2026-12-20",
      task_type: "custom",
      household_id: household.id,
    });
    const saved = await client.api.tasks.update(task.id, {
      notes: "Take spare clothes",
      assignee: "parent-b",
      expected_updated_at: task.updatedAt,
    });
    assert.equal(saved.notes, "Take spare clothes");
    await client.api.auth.setNotifications(false);
    assert.equal(
      (await client.api.auth.getUser()).receivesNotifications,
      false,
    );
    await client.api.auth.logout();
    let revoked = false;
    const stop = client.onUnauthorized(() => {
      revoked = true;
    });
    await assert.rejects(client.api.auth.getUser(), /sign in/i);
    assert.equal(revoked, true);
    stop();
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
    await close();
  }
});

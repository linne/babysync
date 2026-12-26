import { test, expect } from "@playwright/test";
test("A caregiver can plan, log, apply a routine, sign out and sign in again", async ({
  page,
}, info) => {
  const issues: string[] = [];
  page.on("pageerror", (err) => {
    issues.push(err.message);
    console.error(err.message);
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().endsWith("/auth/user"))
      issues.push(res.status() + " " + new URL(res.url()).pathname);
  });
  const email = info.project.name + "@example.org";
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/register");
  await page.locator("#firstName").fill("Sky");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("Synthetic-1234");
  await click("Create Account");
  await page.waitForURL("**/today");
  await click("Add task");
  await page.getByText("Nap", { exact: true }).first().click();
  await click("Add Task");
  await page.getByRole("heading", { name: "Nap", exact: true }).click();
  const editor = page
    .locator("fieldset")
    .filter({ has: page.getByPlaceholder("Add notes...") });
  await editor.getByPlaceholder("Add notes...").fill("Blue blanket");
  await editor
    .getByRole("button", { name: "Assign to Dad", exact: true })
    .click();
  await editor.getByRole("button", { name: "In Progress" }).click();
  const saved = page.waitForResponse(
    (res) =>
      res.request().method() === "PUT" && res.url().includes("/api/tasks/"),
  );
  await click("Save Changes");
  const result = await saved;
  expect(result.ok()).toBeTruthy();
  expect(await result.json()).toMatchObject({
    notes: "Blue blanket",
    status: "in-progress",
    assignee: "parent-b",
  });
  await expect(editor).toHaveCount(0);
  await click("Complete Nap");
  await expect(page.getByRole("button", { name: "Complete Nap" })).toHaveCount(
    0,
  );
  await page.getByTitle("Apply template").click();
  const dialog = page.getByRole("dialog");
  await dialog
    .locator("button")
    .filter({ has: page.locator("h5") })
    .first()
    .click();
  await dialog.getByRole("button", { name: "Apply Template" }).click();
  await expect(dialog).toHaveCount(0);
  await page
    .getByRole("button", { name: /^Complete / })
    .first()
    .waitFor();
  await page.reload();
  await page
    .getByRole("button", { name: /^Complete / })
    .first()
    .waitFor();
  await page.screenshot({
    path: info.outputPath("schedule.png"),
    animations: "disabled",
  });
  await page.goto("/Log");
  await expect(page.getByText("Nap", { exact: true }).first()).toBeVisible();
  await page.goto("/Insights");
  await expect(
    page.getByText("1 sleep entry logged.", { exact: true }),
  ).toBeVisible();
  await page.goto("/Week");
  const day = page.locator('a[href*="/today?date="]').first();
  const dest = await day.getAttribute("href");
  await day.click();
  await page.waitForURL("**" + dest);
  await page.goto("/Settings");
  await click("Log Out");
  await expect(page).toHaveURL("/");
  await page.goto("/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill("Synthetic-1234");
  await click("Sign In");
  await page.waitForURL("**/today");
  await expect(
    page.getByRole("button", { name: "Add task", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  expect(issues).toEqual([]);
});

test("a timed activity survives reload and a failed save, then logs once on retry", async ({
  page,
}, info) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/register");
  await page.locator("#firstName").fill("Alex");
  await page
    .locator("#email")
    .fill("timer-" + info.project.name + "@example.org");
  await page.locator("#password").fill("Test-timer-1234");
  await click("Create Account");
  await page.waitForURL("**/today");
  await click("Add task");
  await page.getByText("Nap", { exact: true }).first().click();
  await click("Start Timer");
  const cancel = page.getByTitle("Cancel timer");
  await expect(cancel).toBeVisible();
  await page.reload();
  await expect(cancel).toBeVisible();
  await page.route("**/api/tasks", (route) => {
    if (route.request().method() !== "POST") return route.continue();
    return route.fulfill({
      status: 503,
      json: { message: "Temporary test interruption" },
    });
  });
  await click("Done");
  await expect(
    page.getByText("Temporary test interruption").first(),
  ).toBeVisible();
  await expect(cancel).toBeVisible();
  await page.unroute("**/api/tasks");
  await click("Done");
  await expect(cancel).toHaveCount(0);
  const response = await page.request.get("/api/tasks");
  expect(await response.json()).toMatchObject([
    { title: "Nap", status: "completed", duration: 1 },
  ]);
});

test("caregivers can export, review and delete their test account", async ({
  page,
}, info) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto("/register");
  await page.locator("#firstName").fill("Dana");
  await page
    .locator("#email")
    .fill("remove-" + info.project.name + "@example.org");
  await page.locator("#password").fill("Account-test-123");
  await click("Create Account");
  await page.waitForURL("**/today");
  await page.goto("/settings");
  await page.getByRole("link", { name: "Delete account", exact: true }).click();
  await expect(page.getByText("My Family", { exact: true })).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: /Download my records/ }).click();
  expect((await download).suggestedFilename()).toBe("tend-records.json");
  await page.getByLabel("Current password").fill("Account-test-123");
  await page.getByLabel(/Type DELETE/).fill("DELETE");
  await click("Permanently delete account");
  await expect(
    page.getByRole("status").filter({ hasText: "Account deleted." }),
  ).toBeVisible();
  expect((await page.request.get("/api/auth/user")).status()).toBe(401);
  await page.goto("/legal?section=privacy");
  await page.getByRole("link", { name: "Delete your account" }).click();
  await expect(
    page.getByRole("link", { name: "Sign in to delete your account" }),
  ).toBeVisible();
});

test("resending verification drops a partial code and submits the new one", async ({
  page,
}, info) => {
  // Simulate the mail challenge in the browser. Server code expiry and consumption
  // are covered separately against PostgreSQL and the in-memory mailbox.
  const sent: (string | undefined)[] = [];
  await page.clock.install();
  await page.route("**/api/auth/register", async (route) => {
    sent.push(route.request().postDataJSON().verificationCode);
    if (sent.length < 3)
      return route.fulfill({
        status: 202,
        json: { verificationRequired: true, message: "Check your inbox." },
      });
    return route.continue();
  });
  await page.goto("/register");
  await page
    .locator("#email")
    .fill("resend-" + info.project.name + "@example.org");
  await page.locator("#password").fill("Fictional-1234");
  await page
    .getByRole("button", { name: "Create Account", exact: true })
    .click();
  const code = page.getByLabel("Email verification code");
  await code.fill("123");
  const verify = page.getByRole("button", {
    name: "Verify email",
    exact: true,
  });
  await expect(verify).toBeDisabled();
  await expect(
    page.getByText("You can resend the code after a minute."),
  ).toBeDisabled();
  await page.clock.fastForward(61000);
  await page.getByRole("button", { name: "Resend code" }).click();
  await expect(code).toHaveValue("");
  await code.fill("23456789");
  await verify.click();
  await page.waitForURL("**/today");
  expect(sent).toEqual([undefined, undefined, "23456789"]);
});

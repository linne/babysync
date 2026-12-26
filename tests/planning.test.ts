import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ALL_STAGE_TEMPLATES,
  SPECIAL_TEMPLATES,
  convertTemplateToTasks,
} from "../shared/planning";
import { weekReport } from "../shared/weekly";

test("weekly summaries include only completed events in the selected local week", () => {
  const report = weekReport(
    [
      { date: "2026-10-31", status: "completed", task_type: "nap" },
      { date: "2026-11-01", status: "completed", taskType: "breastfeed" },
      { date: "2026-11-02", status: "upcoming", taskType: "nap" },
      { date: "2026-11-07", status: "completed", taskType: "nap" },
    ],
    "2026-10-31",
    1,
  );
  assert.equal(report.ageLabel, "2026-10-31 – 2026-11-06");
  assert.equal(report.sleep, "1 sleep entry logged.");
  assert.equal(report.feeding, "1 feeding entry logged.");
  assert.match(report.activity, /2 of 3/);
});
test("public routines contain organizational tasks and can be applied on both platforms", () => {
  for (const t of [...ALL_STAGE_TEMPLATES, ...SPECIAL_TEMPLATES]) {
    const rows = convertTemplateToTasks(t, "2026-12-01", "house");
    assert.equal(rows.length, t.tasks.length);
    for (const row of rows) {
      assert.ok(
        ["custom", "meal-prep", "laundry", "groceries"].includes(row.task_type),
      );
      assert.equal(row.status, "upcoming");
      assert.equal(row.household_id, "house");
    }
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { ageInWeeks, formatAgeLabel, calculateWeekNumber } from "../shared/age";

test("age labels count full local weeks, including the spring clock change", () => {
  const today = new Date(2026, 2, 9, 0, 1);
  assert.equal(ageInWeeks("2026-03-02", today), 1);
  assert.equal(formatAgeLabel("2026-03-01", today), "1 week old");
  assert.equal(calculateWeekNumber("2026-03-02", today), 2);
  assert.equal(calculateWeekNumber("2026-03-03", today), 1);
});

test("month ends, birthdays and missing dates use calendar boundaries", () => {
  const today = new Date(2026, 1, 28);
  assert.equal(formatAgeLabel("2026-01-31", today), "1 month old");
  assert.equal(formatAgeLabel("2024-02-29", today), "2 years old");
  assert.equal(formatAgeLabel("2026-02-29", today), "");
  assert.equal(formatAgeLabel("2026-03-01", today), "");
  assert.equal(ageInWeeks("2026-03-01", today), null);
});

test("first-week transitions never fall through to an older baby routine", async () => {
  for (const path of [
    "../src/components/tend/StageTemplates.jsx",
    "../mobile/src/data/StageTemplates.ts",
  ]) {
    const { getTemplateForAge, ALL_STAGE_TEMPLATES: stages } = await import(
      path
    );
    function birth(weeks: number) {
      const d = new Date();
      d.setDate(d.getDate() - 7 * weeks);
      return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, "0"),
        String(d.getDate()).padStart(2, "0"),
      ].join("-");
    }
    assert.equal(getTemplateForAge(birth(0)), stages[0]);
    assert.equal(getTemplateForAge(birth(1)), stages[1]);
    assert.equal(getTemplateForAge(birth(4)), stages[2]);
    assert.equal(getTemplateForAge(birth(80)), null);
  }
});

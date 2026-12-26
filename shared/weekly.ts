export { calculateWeekNumber, formatAgeLabel } from "./age";

// Derive the report from the household's own records. A missed entry is never interpreted as a missed activity.
const topics = [
  [
    "Handovers",
    "Which detail did you need most when you took over? Put that first in the next note.",
  ],
  [
    "Sharing chores",
    "Which recurring task could move to another caregiver next week?",
  ],
  [
    "Planning a break",
    "Choose a time for each caregiver to finish a shift without rushing.",
  ],
  [
    "Easier mornings",
    "What would make tomorrow morning easier? Add one small preparation task to the evening.",
  ],
  [
    "Supplies",
    "What ran out unexpectedly? Add it to your shared shopping list.",
  ],
  ["A lighter week", "Which optional item can you take off the schedule?"],
  [
    "Working together",
    "Was there a moment when two people did the same job? Agree on an assignee for next time.",
  ],
  [
    "Keeping memories",
    "What would you like to remember about this week? Write a sentence in a shared note.",
  ],
  [
    "A change of plans",
    "Which change was hardest to communicate? Pick a place to record last-minute changes.",
  ],
  [
    "Time away",
    "If a helper took the next shift, what would they want to know?",
  ],
  [
    "Your routine",
    "Which daily tasks were actually useful? Save those as a new template.",
  ],
  [
    "Looking back",
    "Compare two days in the log. What worked well on the calmer one?",
  ],
  [
    "A small thank-you",
    "Choose one thing another caregiver did that saved you time and let them know.",
  ],
];
const iso = (date: Date) => date.toISOString().slice(0, 10);
export function weekBounds(
  birth: string | undefined,
  week: number,
  now = new Date(),
) {
  const localToday = new Date(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()),
  );
  const start = birth
    ? new Date(birth.slice(0, 10) + "T00:00:00Z")
    : new Date(+localToday - 6 * 86400000);
  if (!Number.isFinite(+start)) return weekBounds(undefined, 1, now);
  start.setUTCDate(start.getUTCDate() + 7 * (week - 1));
  return { from: iso(start), to: iso(new Date(+start + 6 * 86400000)) };
}
type Row = {
  date: string;
  status: string;
  task_type?: string;
  taskType?: string;
  assignee?: string;
  notes?: string;
};
export function weekReport(
  rows: Row[],
  birth: string | undefined,
  week: number,
  now = new Date(),
) {
  const { from, to } = weekBounds(birth, week, now);
  const selected = rows.filter((r) => r.date >= from && r.date <= to);
  const done = selected.filter((r) => r.status === "completed");
  const count = (types: string[]) =>
    done.filter((r) => types.includes(r.taskType || r.task_type || "")).length;
  const sleeps = count(["nap", "bedtime", "night-waking"]);
  const feeds = count([
    "breastfeed",
    "bottle-breastmilk",
    "bottle-formula",
    "solids",
  ]);
  const [weekTitle, question] = topics[(week - 1) % topics.length];
  const assigned = new Set(done.map((t) => t.assignee).filter(Boolean)).size;
  const withNotes = selected.filter((t) => t.notes?.trim()).length;
  return {
    weekTitle,
    ageLabel: from + " – " + to,
    activity: selected.length
      ? done.length +
        " of " +
        selected.length +
        " recorded tasks were completed. " +
        withNotes +
        " included notes."
      : "No activities recorded for these dates. Completed tasks and quick logs will appear here.",
    sleep:
      sleeps === 1
        ? "1 sleep entry logged."
        : sleeps + " sleep entries logged.",
    feeding:
      feeds === 1
        ? "1 feeding entry logged."
        : feeds + " feeding entries logged.",
    coverage:
      "Counts reflect what caregivers logged in Tend. Unrecorded activities are not included.",
    coordination: assigned
      ? "Completed tasks had " +
        assigned +
        (assigned === 1 ? " distinct assignee." : " distinct assignees.")
      : "Choose an assignee for the next handoff to make responsibilities visible.",
    reflection: question,
    next:
      week === 52
        ? "Save the parts of this year's routine you want to carry forward."
        : "Open the week view to see what is planned next and adjust tasks together.",
  };
}

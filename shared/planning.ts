import { ageInWeeks } from "./age";
export { formatAgeLabel as formatBabyAge } from "./age";

export const PRIORITY_CONFIG = {
  top: {
    label: "Priority",
    color: "#DC2626",
    bgColor: "#FEE2E2",
    borderColor: "#FECACA",
    icon: "🔴",
  },
  default: {
    label: "Daily",
    color: "#B45309",
    bgColor: "#FEF3C7",
    borderColor: "#FDE68A",
    icon: "🟡",
  },
  flex: {
    label: "Flexible",
    color: "#059669",
    bgColor: "#D1FAE5",
    borderColor: "#A7F3D0",
    icon: "🟢",
  },
};

function plan(
  id: string,
  name: string,
  icon: string,
  minWeeks: number,
  maxWeeks: number,
  focus: string,
  afternoon: string,
  evening: string,
) {
  const row = (
    time: string,
    title: string,
    type = "custom",
    duration = 10,
    priority = "default",
  ) => ({
    title,
    time,
    type,
    task_type: type,
    start_time: time,
    duration,
    priority,
  });
  return {
    id,
    name,
    icon,
    ageRange: { minWeeks, maxWeeks },
    category: "age-based",
    age_range:
      minWeeks === 0 ? "Week 1" : "Weeks " + (minWeeks + 1) + "–" + maxWeeks,
    description:
      "Example handoff times. Adjust this checklist to your household.",
    tasks: [
      row("07:30", "Review overnight notes", "custom", 10, "top"),
      row("08:00", "Choose today's shifts"),
      row("09:15", focus),
      row("10:30", "Put on a load of laundry", "laundry", 15, "flex"),
      row("12:00", "Prepare lunch for caregivers", "meal-prep", 25),
      row("13:00", "Share a midday update"),
      row("15:30", afternoon, "custom", 15, "flex"),
      row("17:30", "Check tomorrow's supplies", "groceries", 10),
      row("19:00", evening),
      row("20:30", "Write a handoff note", "custom", 5, "top"),
    ],
  };
}

// These are household chores and coordination prompts. Caregivers choose their own care events.
export const ALL_STAGE_TEMPLATES = [
  plan(
    "week-one",
    "First week at home",
    "🏠",
    0,
    1,
    "Set up the changing station",
    "Ask a helper to pick up groceries",
    "Decide who will handle messages",
  ),
  plan(
    "weeks-two-four",
    "Finding a rhythm",
    "🌱",
    1,
    4,
    "Restock the diaper bag",
    "Check which supplies ran low",
    "Compare tomorrow's calendars",
  ),
  plan(
    "weeks-five-eight",
    "Sharing the day",
    "☀️",
    4,
    8,
    "Agree on a time to switch shifts",
    "Set aside clothes to wash",
    "Make a list for the next helper",
  ),
  plan(
    "weeks-nine-sixteen",
    "Out and about",
    "🎒",
    8,
    16,
    "Pack a spare outfit",
    "Check the route for tomorrow",
    "Empty and repack the day bag",
  ),
  plan(
    "weeks-seventeen-twenty",
    "A busy household",
    "🧺",
    16,
    20,
    "Sort clothes by size",
    "Make space for shared supplies",
    "Check the family calendar",
  ),
  plan(
    "weeks-twentyone-twentysix",
    "A new schedule",
    "🗓️",
    20,
    26,
    "Confirm the morning handoff",
    "Review regular errands",
    "Agree on a backup pickup plan",
  ),
  plan(
    "weeks-twentyseven-thirtytwo",
    "Caregiver handoffs",
    "🤝",
    26,
    32,
    "Write a note for the next caregiver",
    "Pack an extra set of clothes",
    "Confirm the next handoff time",
  ),
  plan(
    "weeks-thirtythree-fiftytwo",
    "Family routines",
    "🌿",
    32,
    52,
    "Choose a shared errand",
    "Sort items for the next outing",
    "Review the week together",
  ),
];
export const SPECIAL_TEMPLATES = [
  plan(
    "visitor",
    "A helper is visiting",
    "🫶",
    0,
    52,
    "Make a short list of helpful chores",
    "Show the helper where supplies live",
    "Check off finished chores",
  ),
  plan(
    "away",
    "Away from home",
    "🧳",
    0,
    52,
    "Pack the travel bag",
    "Confirm transport and key pickup",
    "Check the return journey",
  ),
];
export function getTemplateForAge(birthDate: string) {
  const weeks = ageInWeeks(birthDate);
  if (weeks === null) return null;
  return (
    ALL_STAGE_TEMPLATES.find(
      (t) => weeks >= t.ageRange.minWeeks && weeks < t.ageRange.maxWeeks,
    ) ?? null
  );
}

type TemplateRow = {
  type?: string;
  task_type?: string;
  taskType?: string;
  time?: string;
  start_time?: string;
  startTime?: string;
  title: string;
  duration?: number;
  notes?: string;
  priority?: string;
  default_assignee?: string;
  assignee?: string;
};
export function convertTemplateToTasks(
  template: { tasks: TemplateRow[] },
  date: string,
  householdId: string,
) {
  return template.tasks.map((task, i) => {
    const assignee = task.default_assignee || task.assignee;
    return {
      household_id: householdId,
      title: task.title,
      task_type:
        task.task_type ||
        task.taskType ||
        task.type?.replaceAll("_", "-") ||
        "custom",
      start_time: task.start_time || task.startTime || task.time || null,
      duration: task.duration ?? 30,
      notes: task.notes || "",
      priority: task.priority || "default",
      date,
      status: "upcoming",
      assignee:
        assignee && assignee !== "alternate"
          ? assignee
          : i % 2 === 0
            ? "parent-a"
            : "parent-b",
    };
  });
}

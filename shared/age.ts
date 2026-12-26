// Date-only values are local calendar dates, even during a daylight-saving change.
function birthDay(value: string) {
  if (!value) return null;
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  const birth = new Date(year, month - 1, day);
  if (
    birth.getFullYear() !== year ||
    birth.getMonth() !== month - 1 ||
    birth.getDate() !== day
  )
    return null;
  return birth;
}

function days(date: Date) {
  return (
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  );
}

export function ageInWeeks(value: string, today = new Date()) {
  const birth = birthDay(value);
  return birth && days(today) >= days(birth)
    ? Math.floor((days(today) - days(birth)) / 7)
    : null;
}

// Insights name the current week, while age labels count completed weeks.
export function calculateWeekNumber(value: string, today = new Date()) {
  return Math.min(52, (ageInWeeks(value, today) ?? 0) + 1);
}

function unit(count: number, label: string) {
  return count + " " + label + (count === 1 ? "" : "s");
}

export function formatAgeLabel(value: string, today = new Date()) {
  const birth = birthDay(value);
  if (!birth || days(today) < days(birth)) return "";
  const elapsed = days(today) - days(birth);
  if (elapsed < 7) return unit(elapsed, "day") + " old";
  const year = today.getFullYear(),
    month = today.getMonth();
  const lastDay = new Date(year, month + 1, 0).getDate();
  let months = (year - birth.getFullYear()) * 12 + month - birth.getMonth();
  if (today.getDate() < Math.min(birth.getDate(), lastDay)) months--;
  if (months === 0) return unit(Math.floor(elapsed / 7), "week") + " old";
  if (months < 12) return unit(months, "month") + " old";
  return (
    unit(Math.floor(months / 12), "year") +
    (months % 12 ? ", " + unit(months % 12, "month") : "") +
    " old"
  );
}

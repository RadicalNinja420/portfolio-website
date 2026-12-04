const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2024-12" → "Dec 2024", "2024" → "2024", "present" → "Present". */
export function formatYearMonth(value: string): string {
  if (value === "present") return "Present";
  const [year, month] = value.split("-");
  const name = month ? MONTHS[Number(month) - 1] : undefined;
  return name ? `${name} ${year}` : (year ?? value);
}

/** "2017"–"2020" → "2017–2020"; with months, spaced: "Jan 2022 – Dec 2024". */
export function formatPeriod(start?: string, end?: string): string {
  if (!start && !end) return "";
  if (!start) return formatYearMonth(end ?? "");
  if (!end || start === end) return formatYearMonth(start);
  const a = formatYearMonth(start);
  const b = formatYearMonth(end);
  const spaced = start.includes("-") || end.includes("-") || end === "present";
  return spaced ? `${a} – ${b}` : `${a}–${b}`;
}

export const projectStatusLabel = {
  live: "Live",
  built: "Built",
  prototype: "Prototype",
  "in-progress": "In progress",
  planned: "Planned",
  done: "Done",
} as const;

export const depthLabel = {
  work: "Used at work",
  project: "Built with it",
  study: "Studied",
} as const;

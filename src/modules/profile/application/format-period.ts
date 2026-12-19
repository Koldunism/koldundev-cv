const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** `"2024-03"` → `"Mar 2024"`. Fixed English names: no locale or timezone dependence at build. */
export function formatMonth(yearMonth: string): string {
  const [year, month] = yearMonth.split("-");
  return `${MONTHS[Number(month) - 1]} ${year}`;
}

/** `end: null` means the item is ongoing. */
export function formatPeriod(start: string, end: string | null): string {
  if (end === null) return `${formatMonth(start)} – Present`;
  if (end === start) return formatMonth(start);
  return `${formatMonth(start)} – ${formatMonth(end)}`;
}

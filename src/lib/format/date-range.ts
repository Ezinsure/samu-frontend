/** Local calendar date as YYYY-MM-DD (avoids UTC day shift). */
export function isoLocalDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** First day of the month containing `date`. */
export function isoMonthStart(date = new Date()): string {
  return isoLocalDate(new Date(date.getFullYear(), date.getMonth(), 1));
}

/** Default filter range: 1st of the current month through today. */
export function currentMonthDateRange(date = new Date()): {
  from: string;
  to: string;
} {
  return {
    from: isoMonthStart(date),
    to: isoLocalDate(date),
  };
}

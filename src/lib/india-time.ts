// Times in the admin are always Indian time, wherever the person is.
const MINUTES = 330;
/** "2026-12-30T06:00" typed in India becomes an exact moment, or null. */
export const fromIndia = (text: string) => {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(text)) return null;
  const date = new Date(`${text}:00+05:30`);
  return Number.isNaN(date.getTime()) ? null : date;
};
/** The opposite, for a date and time box. */
export const toIndia = (iso: string | Date) => new Date(new Date(iso).getTime() + MINUTES * 60_000).toISOString().slice(0, 16);
/** Midnight in India at the start of today, minus some days. */
export const indiaDay = (daysAgo = 0, now = new Date()) => toIndia(new Date(now.getTime() - daysAgo * 86_400_000)).slice(0, 10);

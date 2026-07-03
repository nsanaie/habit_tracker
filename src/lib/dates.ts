/**
 * Date helpers. Device-local time is the source of truth for "today":
 * day keys are always local calendar dates ("YYYY-MM-DD") computed with
 * local Date methods — never toISOString()/UTC.
 */

const pad = (n: number) => String(n).padStart(2, "0");

/** local calendar date key for a Date */
export const keyOf = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Date (local midnight) for a day key */
export const fromKey = (k: string): Date => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
};

/** add n calendar days (DST-safe: setDate does calendar arithmetic) */
export const addDays = (d: Date, n: number): Date => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

export const addDaysKey = (k: string, n: number): string => keyOf(addDays(fromKey(k), n));

export const todayKey = (): string => keyOf(new Date());

/** Monday-start week */
export const startOfWeek = (d: Date): Date => {
  const x = new Date(d);
  const dow = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - dow);
  x.setHours(0, 0, 0, 0);
  return x;
};

export const startOfWeekKey = (k: string): string => keyOf(startOfWeek(fromKey(k)));

export const fmt = (k: string): string =>
  fromKey(k).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

export const monthShort = (k: string): string =>
  fromKey(k).toLocaleDateString(undefined, { month: "short" }).slice(0, 3);

/** IANA timezone of the device, stored with completions for auditability */
export const deviceTz = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

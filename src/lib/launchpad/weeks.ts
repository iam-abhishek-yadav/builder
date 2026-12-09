/** Launch weeks run Sunday 00:00 UTC through the following Sunday, exclusive. */

const DAY_MS = 86_400_000;

export type Week = {
  /** Sunday, YYYY-MM-DD in UTC. */
  key: string;
  start: Date;
  /** Exclusive: the next Sunday. */
  end: Date;
};

export function isoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function startOfWeek(date: Date) {
  const midnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const weekday = new Date(midnight).getUTCDay();
  return new Date(midnight - weekday * DAY_MS);
}

export function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * DAY_MS);
}

export function currentWeek(now: Date): Week {
  return weekFromDate(now);
}

/**
 * Parses a YYYY-MM-DD key. A mid-week date snaps to that week's Sunday, so callers
 * that want an exact Sunday compare `week.key` with the input.
 */
export function weekFromKey(key: string): Week | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const parsed = new Date(`${key}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || isoDate(parsed) !== key) return null;
  return weekFromDate(parsed);
}

export function addWeek(week: Week, delta: number): Week {
  return weekFromDate(addDays(week.start, delta * 7));
}

export function shiftWeekKey(key: string, delta: number) {
  const week = weekFromKey(key);
  return week ? addWeek(week, delta).key : null;
}

/** The seven UTC dates of a week, Sunday first. */
export function weekDays(key: string) {
  const week = weekFromKey(key);
  if (!week) return [];
  return Array.from({ length: 7 }, (_, i) => isoDate(addDays(week.start, i)));
}

export function launchpadHref(key: string, currentKey: string) {
  return key === currentKey ? "/launchpad" : `/launchpad?week=${key}`;
}

export function weekKicker(key: string, currentKey: string) {
  if (key === currentKey) return "This week";
  const current = weekFromKey(currentKey);
  if (current && addWeek(current, -1).key === key) return "Last week";
  return "Past week";
}

/** "Sun, Dec 7 – Sat, Dec 13", with the year when the week isn't in the current week's year. */
export function formatWeekSpan(key: string, currentKey: string) {
  const week = weekFromKey(key);
  if (!week) return key;
  const last = addDays(week.end, -1);
  const currentYear = Number(currentKey.slice(0, 4));
  const crossYear = week.start.getUTCFullYear() !== last.getUTCFullYear();
  const fmt = (date: Date) =>
    date.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: crossYear || date.getUTCFullYear() !== currentYear ? "numeric" : undefined,
      timeZone: "UTC",
    });
  return `${fmt(week.start)} – ${fmt(last)}`;
}

export function weekChipLabel(key: string, currentKey: string) {
  if (key === currentKey) return "This week";
  const week = weekFromKey(key);
  if (!week) return key;
  const withYear = week.start.getUTCFullYear() !== Number(currentKey.slice(0, 4));
  return week.start.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: withYear ? "numeric" : undefined,
    timeZone: "UTC",
  });
}

const WEEKDAY_NARROW = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function weekdayNarrow(iso: string) {
  const date = new Date(`${iso}T00:00:00.000Z`);
  return WEEKDAY_NARROW[date.getUTCDay()] ?? "";
}

export function dayOfMonth(iso: string) {
  return Number(iso.slice(8, 10));
}

export function formatDayLong(iso: string) {
  return new Date(`${iso}T00:00:00.000Z`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** "Thursday, Nov 26" for a launch that is no longer "today". */
export function formatLaunchDay(date: Date) {
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** "Nov 26", for a compact card. */
export function formatLaunchDate(date: Date) {
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** Up to six week keys around the selection, never past the current week or before the first launch. */
export function visibleWeekKeys(selectedKey: string, currentKey: string, earliestKey: string | null) {
  const current = weekFromKey(currentKey);
  const selected = weekFromKey(selectedKey);
  if (!current || !selected) return [currentKey];

  const selectedKeyClamped = selected.start.getTime() > current.start.getTime() ? current.key : selected.key;
  if (!earliestKey) {
    return selectedKeyClamped === current.key ? [current.key] : [selectedKeyClamped, current.key];
  }

  const selectedWeek = weekFromKey(selectedKeyClamped);
  if (!selectedWeek) return [current.key];

  const WINDOW = 6;
  const behind = Math.round((current.start.getTime() - selectedWeek.start.getTime()) / (7 * DAY_MS));
  let end = current;
  if (behind >= WINDOW) {
    const shifted = addWeek(selectedWeek, WINDOW - 1);
    end = shifted.start.getTime() > current.start.getTime() ? current : shifted;
  }

  const keys: string[] = [];
  for (let i = WINDOW - 1; i >= 0; i--) {
    const key = addWeek(end, -i).key;
    if (key > current.key || key < earliestKey) continue;
    keys.push(key);
  }
  if (!keys.includes(selectedKeyClamped) && selectedKeyClamped <= current.key) keys.unshift(selectedKeyClamped);
  return keys;
}

function weekFromDate(date: Date): Week {
  const start = startOfWeek(date);
  return { key: isoDate(start), start, end: addDays(start, 7) };
}

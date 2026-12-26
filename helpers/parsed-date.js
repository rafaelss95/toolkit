import { numberFrom } from '#helpers/parsed-number.js';

const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/u;
const INSTANT_PATTERN =
  /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,9})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/u;

export function calendarDateAt(instant, timeZone) {
  const milliseconds = Number(instant);
  const parts = new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'numeric',
    timeZone: String(timeZone),
    year: 'numeric',
  }).formatToParts(milliseconds);
  const numberOf = (name) => numberFrom(parts.find(({ type }) => type === name)?.value);
  return { day: numberOf('day'), month: numberOf('month'), year: numberOf('year') };
}

export function calendarDateFrom(text) {
  const date = calendarDateOrNull(text);
  if (date == null) {
    throw new RangeError(`Expected a day, such as 2026-12-26, and got "${String(text)}".`);
  }
  return date;
}

export function calendarDateOrNull(text) {
  const day = String(text ?? '');
  const midnight = CALENDAR_DATE_PATTERN.test(day) ? dateOrNull(`${day}T00:00:00.000Z`) : null;
  if (midnight == null || !midnight.toISOString().startsWith(day)) {
    return null;
  }
  return {
    day: midnight.getUTCDate(),
    month: midnight.getUTCMonth() + 1,
    year: midnight.getUTCFullYear(),
  };
}

export function instantFrom(text) {
  const instant = instantOrNull(text);
  if (instant == null) {
    throw new RangeError(
      `Expected a moment with its time zone, such as 2026-12-26T09:00:00Z, and got "${String(text)}".`,
    );
  }
  return instant;
}

export function instantOrNull(text) {
  const moment = String(text ?? '');
  const [, day] = INSTANT_PATTERN.exec(moment) ?? [];
  return calendarDateOrNull(day) == null ? null : dateOrNull(moment);
}

function dateOrNull(text) {
  const date = new Date(String(text));
  return Number.isNaN(date.getTime()) ? null : date;
}

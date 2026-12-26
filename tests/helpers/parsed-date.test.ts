import { expect, test } from 'vitest';
import {
  calendarDateAt,
  calendarDateFrom,
  calendarDateOrNull,
  instantFrom,
  instantOrNull,
} from '#helpers/parsed-date.js';

const christmasDay = { day: 25, month: 12, year: 2026 };
const dayAfterChristmas = { day: 26, month: 12, year: 2026 };
const leapDay = { day: 29, month: 2, year: 2028 };

test('a day has its day, month, and year as numbers', () => {
  expect(calendarDateFrom('2026-12-25')).toStrictEqual(christmasDay);
  expect(calendarDateOrNull('2028-02-29')).toStrictEqual(leapDay);
});

test.each([
  '',
  '1',
  '2026-02-29',
  '2026-02-30',
  '2026-1-5',
  '2026-12-25T09:00:00Z',
  '2026-13-01',
  '25/12/2026',
  'abc',
  null,
  undefined,
])('%j is no day of the calendar', (text) => {
  expect(calendarDateOrNull(text)).toBeNull();
  expect(() => calendarDateFrom(text)).toThrow(RangeError);
});

test.each([
  ['2026-12-25T09:00Z', '2026-12-25T09:00:00.000Z'],
  ['2026-12-25T09:00:00Z', '2026-12-25T09:00:00.000Z'],
  ['2026-12-25T09:00:00.5Z', '2026-12-25T09:00:00.500Z'],
  ['2026-12-25T23:59:59-03:00', '2026-12-26T02:59:59.000Z'],
])('the text %j is the moment %s', (text, moment) => {
  expect(instantFrom(text).toISOString()).toBe(moment);
  expect(instantOrNull(text)?.toISOString()).toBe(moment);
});

test.each([
  '',
  '1',
  '2026-02-30T09:00:00Z',
  '2026-12-25',
  '2026-12-25 09:00:00',
  '2026-12-25T09:00:00',
  '2026-12-25T24:00:00Z',
  '2026-12-25T09:60:00Z',
  'abc',
  null,
  undefined,
])('%j is no moment with a time zone', (text) => {
  expect(instantOrNull(text)).toBeNull();
  expect(() => instantFrom(text)).toThrow(RangeError);
});

test('the day of a moment depends on the time zone', () => {
  const moment = instantFrom('2026-12-26T02:59:59Z');
  expect(calendarDateAt(moment, 'America/Maceio')).toStrictEqual(christmasDay);
  expect(calendarDateAt(moment, 'UTC')).toStrictEqual(dayAfterChristmas);
});

test('a moment that is no date has no day', () => {
  expect(() => calendarDateAt(new Date(Number.NaN), 'UTC')).toThrow(RangeError);
});

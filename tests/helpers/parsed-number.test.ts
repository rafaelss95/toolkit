import { expect, test } from 'vitest';
import {
  hexadecimalFrom,
  hexadecimalOrNull,
  numberFrom,
  numberOrNull,
} from '#helpers/parsed-number.js';

const LARGE_DIGIT_COUNT = 300;
const RED_NUMBER = 255;
const TOO_MANY_DIGITS = 'f'.repeat(LARGE_DIGIT_COUNT);

test.each(['-12.5', '0', '1e+21', '1e-7', '28.9'])('the text %j is a number', (text) => {
  expect(String(numberFrom(text))).toBe(text);
  expect(String(numberOrNull(text))).toBe(text);
});

test.each([
  ['.5', '0.5'],
  ['007', '7'],
  ['1.50', '1.5'],
])('the text %j is the number %s', (text, number) => {
  expect(String(numberFrom(text))).toBe(number);
});

test.each([
  '',
  ' ',
  ' 5',
  '-',
  '.',
  '0x10',
  '1,5',
  '1.500,00',
  '12px',
  '1e999',
  'abc',
  'Infinity',
  'NaN',
  null,
  undefined,
])('%j is refused and never turns into zero or NaN', (text) => {
  expect(numberOrNull(text)).toBeNull();
  expect(() => numberFrom(text)).toThrow(RangeError);
});

test('a hexadecimal text is a number of base sixteen', () => {
  expect(hexadecimalFrom('ff')).toBe(RED_NUMBER);
  expect(hexadecimalOrNull('FF')).toBe(RED_NUMBER);
});

test.each(['', '#ff', '0xff', 'fg', TOO_MANY_DIGITS, null])(
  '%j is no hexadecimal number',
  (text) => {
    expect(hexadecimalOrNull(text)).toBeNull();
    expect(() => hexadecimalFrom(text)).toThrow(RangeError);
  },
);

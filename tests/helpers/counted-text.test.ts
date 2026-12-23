import { expect, test } from 'vitest';
import { countedText, countForm, groupedNumber } from '#helpers/counted-text.js';

const LARGE_COUNT = 1500;
const PAIR_COUNT = 2;

test('a count picks the singular for one and the plural for the rest', () => {
  expect(countedText(0, 'uva', 'uvas')).toBe('0 uvas');
  expect(countedText(1, 'uva', 'uvas')).toBe('1 uva');
  expect(countedText(PAIR_COUNT, 'uva', 'uvas')).toBe('2 uvas');
  expect(countForm(1, 'madura', 'maduras')).toBe('madura');
  expect(countForm(PAIR_COUNT, 'madura', 'maduras')).toBe('maduras');
});

test('a large number is grouped the way the language writes it', () => {
  expect(groupedNumber(LARGE_COUNT)).toBe('1.500');
  expect(groupedNumber(LARGE_COUNT, 'en')).toBe('1,500');
  expect(countedText(LARGE_COUNT, 'grape', 'grapes', 'en')).toBe('1,500 grapes');
});

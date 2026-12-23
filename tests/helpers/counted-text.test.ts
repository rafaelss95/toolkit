import { expect, test } from 'vitest';
import { countedText, countForm, groupedNumber } from '#helpers/counted-text.js';

const largeCount = 1500;
const pairCount = 2;

test('a count picks the singular for one and the plural for the rest', () => {
  expect(countedText(0, 'uva', 'uvas')).toBe('0 uvas');
  expect(countedText(1, 'uva', 'uvas')).toBe('1 uva');
  expect(countedText(pairCount, 'uva', 'uvas')).toBe('2 uvas');
  expect(countForm(1, 'madura', 'maduras')).toBe('madura');
  expect(countForm(pairCount, 'madura', 'maduras')).toBe('maduras');
});

test('a large number is grouped the way the language writes it', () => {
  expect(groupedNumber(largeCount)).toBe('1.500');
  expect(groupedNumber(largeCount, 'en')).toBe('1,500');
  expect(countedText(largeCount, 'grape', 'grapes', 'en')).toBe('1,500 grapes');
});

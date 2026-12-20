import { expect, test } from 'vitest';
import { formatList } from '#source/checks/format-list';

test('format list joins values in prose', () => {
  expect(formatList([])).toBe('');
  expect(formatList(['is'])).toBe('is');
  expect(formatList(['has', 'is'])).toBe('has or is');
  expect(formatList(['can', 'has', 'is'])).toBe('can, has, or is');
});

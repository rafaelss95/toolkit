import { expect, test } from 'vitest';
import { maskCommand, redactedText } from '#source/masked-texts';

test('a masked text is escaped the way GitHub reads a workflow command', () => {
  expect(maskCommand('grapes')).toBe('::add-mask::grapes\n');
  expect(maskCommand('50%\r\nripe')).toBe('::add-mask::50%25%0D%0Aripe\n');
});

test('a report hides every masked text', () => {
  expect(redactedText('/grapes/hidden/ answers 404 at hidden', ['hidden', ''])).toBe(
    '/grapes/***/ answers 404 at ***',
  );
});

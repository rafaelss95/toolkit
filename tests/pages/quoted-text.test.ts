import { expect, test } from 'vitest';
import { quotedText } from '#source/pages/quoted-text';

test('a long text is cut, and a short one stays whole', () => {
  expect(quotedText('Grapes')).toBe('"Grapes"');
  expect(quotedText('Grapes and pears and figs and kiwis and plums')).toBe(
    '"Grapes and pears and figs and kiwis and ..."',
  );
});

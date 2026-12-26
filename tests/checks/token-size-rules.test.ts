import { expect, test } from 'vitest';
import { tokenSizeProblems } from '#source/checks/token-size-rules';

test('a token named by its size holds that size', () => {
  const style = [
    ':root {',
    '  --duration-150: 0.4s;',
    '  --duration-400: 400ms;',
    '  --font-size-14: 0.875rem;',
    '  --radius-8: 1rem;',
    '  --radius-pill: 999px;',
    '  --space-16: 12px;',
    '  --space-24: 1.2.3px;',
    '  --space-8: calc(1rem / 2);',
    '}',
  ].join('\n');
  expect(tokenSizeProblems('tokens.css', style)).toStrictEqual([
    'tokens.css:2 names --duration-150 but gives it 0.4s, which is 400',
    'tokens.css:5 names --radius-8 but gives it 1rem, which is 16',
    'tokens.css:7 names --space-16 but gives it 12px, which is 12',
  ]);
});

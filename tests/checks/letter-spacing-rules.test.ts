import { expect, test } from 'vitest';
import { letterSpacingProblems } from '#source/checks/letter-spacing-rules';

test('letter spacing uses the letter spacing tokens', () => {
  const style = [
    '.title { letter-spacing: var(--letter-spacing-tight); }',
    '.eyebrow { letter-spacing: 0.16em; }',
    '.figure { letter-spacing: -0.02em; }',
    '.badge { letter-spacing: 0.0625rem; }',
    '.button { letter-spacing: inherit; }',
    '.label { letter-spacing: 0; }',
    '.note::after { content: "letter-spacing: 1em"; }',
    '',
  ].join('\n');
  expect(letterSpacingProblems('type.css', style)).toEqual([
    'type.css sets letter-spacing with a length, use a letter spacing token such as var(--letter-spacing-wide)',
    'type.css sets letter-spacing with a length, use a letter spacing token such as var(--letter-spacing-wide)',
    'type.css sets letter-spacing with a length, use a letter spacing token such as var(--letter-spacing-wide)',
  ]);
});

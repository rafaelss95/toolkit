import { expect, test } from 'vitest';
import { marginProblems } from '#source/checks/margin-rules';

test('a scrollbar track may use a margin to end before the footer', () => {
  expect(
    marginProblems('layout.css', '.scroller::-webkit-scrollbar-track { margin-bottom: 4rem; }'),
  ).toStrictEqual([]);
});

test('margins only center a block, and the reset clears them', () => {
  const style = [
    '.card { margin-top: 1rem; gap: 1rem; }',
    '.wrap { margin-inline: auto; }',
    '.list { margin: 0 auto; }',
    '.note::after { content: "margin: 2rem"; }',
    '',
  ].join('\n');
  expect(marginProblems('card.css', style)).toStrictEqual([
    'card.css sets margin-top, space items with gap and center with margin-inline: auto',
    'card.css sets margin, space items with gap and center with margin-inline: auto',
  ]);
  expect(marginProblems('/repository/src/styles/reset.css', '* { margin: 0; }')).toStrictEqual([]);
  expect(marginProblems('card.css', '* { margin: 0; }')).toStrictEqual([
    'card.css sets margin, space items with gap and center with margin-inline: auto',
  ]);
});

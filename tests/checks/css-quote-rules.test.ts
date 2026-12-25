import { expect, test } from 'vitest';
import { cssQuoteProblems } from '#source/checks/css-quote-rules';

test('a string in a style sheet takes single quotes, as the code does', () => {
  const style = [
    '.card[data-tone="red"] { color: var(--red); }',
    '.card::before { content: "•"; }',
    '@import url("tokens.css");',
  ].join('\n');
  const hint = 'with double quotes, use single quotes as the code does';
  expect(cssQuoteProblems('card.css', style)).toStrictEqual([
    `card.css:1 writes "red" ${hint}`,
    `card.css:2 writes "•" ${hint}`,
    `card.css:3 writes "tokens.css" ${hint}`,
  ]);
});

test('single quotes, a text with an apostrophe, and the charset pass', () => {
  const style = [
    '@charset "UTF-8";',
    ".card[data-tone='red'] { color: var(--red); }",
    '.card::after { content: \'say "hi"\'; }',
    '.card::before { content: "it\'s"; }',
  ].join('\n');
  expect(cssQuoteProblems('card.css', style)).toStrictEqual([]);
});

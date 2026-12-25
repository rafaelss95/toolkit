import { expect, test } from 'vitest';
import { userSelectProblems } from '#source/checks/user-select-rules';

test('user-select has its Safari twin with the same value', () => {
  const style = [
    '.card { -webkit-user-select: none; user-select: none; }',
    '.badge { user-select: none; }',
    '.sheet { -webkit-user-select: text; user-select: none; }',
  ].join('\n');
  const hint = 'sets user-select without -webkit-user-select: none beside it, which Safari needs';
  expect(userSelectProblems('card.css', style)).toStrictEqual([
    `card.css:2 ${hint}`,
    `card.css:3 ${hint}`,
  ]);
});

import { expect, test } from 'vitest';
import { conditionProblems } from '#source/checks/condition-rules';
import { parsedSource } from '#source/checks/syntax-tree';

function problemsOf(lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return conditionProblems('fruit.ts', parsedSource('fruit.ts', lines.join('\n')));
}

test('an expression joins at most four conditions', () => {
  expect(
    problemsOf([
      'const isRipe = isRed && isSoft && (isSweet || isLarge) && !isOld;',
      'const isReady = (isRed && isSoft) || (isGreen && isHard) || isCut;',
    ]),
  ).toEqual([
    'fruit.ts:1 joins 5 conditions in one expression, keep at most 4 by naming the parts or moving them into functions',
    'fruit.ts:2 joins 5 conditions in one expression, keep at most 4 by naming the parts or moving them into functions',
  ]);
});

test('four conditions, named parts, and other operators pass', () => {
  expect(
    problemsOf([
      'const isRipe = isRed && isSoft && (isSweet || isLarge);',
      'const isReady = isRipe && isClean && isDry && isPacked;',
      'const name = first ?? second ?? third ?? fourth ?? fifth;',
      'const total = one + two + three + four + five;',
      'const isChosen = pick(isRed && isSoft, isSweet && isLarge, isOld);',
    ]),
  ).toEqual([]);
});

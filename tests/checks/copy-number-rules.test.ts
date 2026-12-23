import { expect, test } from 'vitest';
import { copyNumberProblems } from '#source/checks/copy-number-rules';
import { parsedSource } from '#source/checks/syntax-tree';

const backtick = '`';
const copyPath = 'source/copy.ts';
const countPlaceholder = ['$', "{countedText(dayCount, 'dia', 'dias')}"].join('');
const dayPlaceholder = ['$', '{day}'].join('');

function problemsOf(filePath: string, text: string): ReadonlyArray<string> {
  return copyNumberProblems(filePath, parsedSource(filePath, text));
}

test('the copy takes every number it writes as a parameter', () => {
  expect(problemsOf(copyPath, "const text = { guaranteeNote: 'Garantia de 7 dias' };")).toEqual([
    'source/copy.ts:1 writes the number 7 in the copy, take it as a parameter so the caller passes the number from the module that owns it',
  ]);
  expect(
    problemsOf(
      copyPath,
      `const note = ${backtick}até ${dayPlaceholder} de dezembro de 2026${backtick};`,
    ),
  ).toEqual([
    'source/copy.ts:1 writes the number 2026 in the copy, take it as a parameter so the caller passes the number from the module that owns it',
  ]);
  expect(problemsOf(copyPath, "const discount = '50% OFF';")).toEqual([
    'source/copy.ts:1 writes the number 50 in the copy, take it as a parameter so the caller passes the number from the module that owns it',
  ]);
  expect(
    problemsOf(copyPath, `const note = ${backtick}Garantia de ${countPlaceholder}${backtick};`),
  ).toEqual([]);
});

test('a paper size, a law article, an ordinal, and 100% stay in the copy', () => {
  expect(problemsOf(copyPath, "const paper = 'Em folha A4.';")).toEqual([]);
  expect(
    problemsOf(copyPath, "const rights = 'Pela Lei Geral de Proteção de Dados, artigo 18.';"),
  ).toEqual([]);
  expect(problemsOf(copyPath, "const place = 'O 1º lugar';")).toEqual([]);
  expect(problemsOf(copyPath, "const footer = 'Folheto 100% digital';")).toEqual([]);
});

test('only the copy file is checked', () => {
  expect(problemsOf('source/price-phase.ts', "const day = '24';")).toEqual([]);
});

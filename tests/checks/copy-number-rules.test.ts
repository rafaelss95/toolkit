import { expect, test } from 'vitest';
import { copyNumberProblems } from '#source/checks/copy-number-rules';
import { parsedSource } from '#source/checks/syntax-tree';

const BACKTICK = '`';
const COPY_PATH = 'source/copy.ts';
const COUNT_PLACEHOLDER = ['$', "{countedText(dayCount, 'dia', 'dias')}"].join('');
const DAY_PLACEHOLDER = ['$', '{day}'].join('');

function problemsOf(filePath: string, text: string): ReadonlyArray<string> {
  return copyNumberProblems(filePath, parsedSource(filePath, text));
}

test('the copy takes every number it writes as a parameter', () => {
  expect(problemsOf(COPY_PATH, "const text = { guaranteeNote: 'Garantia de 7 dias' };")).toEqual([
    'source/copy.ts:1 writes the number 7 in the copy, take it as a parameter so the caller passes the number from the module that owns it',
  ]);
  expect(
    problemsOf(
      COPY_PATH,
      `const note = ${BACKTICK}até ${DAY_PLACEHOLDER} de dezembro de 2026${BACKTICK};`,
    ),
  ).toEqual([
    'source/copy.ts:1 writes the number 2026 in the copy, take it as a parameter so the caller passes the number from the module that owns it',
  ]);
  expect(problemsOf(COPY_PATH, "const discount = '50% OFF';")).toEqual([
    'source/copy.ts:1 writes the number 50 in the copy, take it as a parameter so the caller passes the number from the module that owns it',
  ]);
  expect(
    problemsOf(COPY_PATH, `const note = ${BACKTICK}Garantia de ${COUNT_PLACEHOLDER}${BACKTICK};`),
  ).toEqual([]);
});

test('a paper size, a law article, an ordinal, and 100% stay in the copy', () => {
  expect(problemsOf(COPY_PATH, "const paper = 'Em folha A4.';")).toEqual([]);
  expect(
    problemsOf(COPY_PATH, "const rights = 'Pela Lei Geral de Proteção de Dados, artigo 18.';"),
  ).toEqual([]);
  expect(problemsOf(COPY_PATH, "const place = 'O 1º lugar';")).toEqual([]);
  expect(problemsOf(COPY_PATH, "const footer = 'Folheto 100% digital';")).toEqual([]);
});

test('only the copy file is checked', () => {
  expect(problemsOf('source/price-phase.ts', "const day = '24';")).toEqual([]);
});

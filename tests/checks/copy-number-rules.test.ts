import { expect, test } from 'vitest';
import { copyNumberProblems } from '#source/checks/copy-number-rules';
import { parsedSource } from '#source/checks/syntax-tree';

const COPY_PATH = 'source/copy.ts';

function problemsOf(filePath: string, text: string): ReadonlyArray<string> {
  return copyNumberProblems(parsedSource(filePath, text));
}

test('the copy takes every number it writes as a parameter', () => {
  expect(
    problemsOf(COPY_PATH, "const text = { guaranteeNote: 'Garantia de 7 dias' };"),
  ).toStrictEqual([
    'source/copy.ts:1 writes the number 7 in the copy, take it as a parameter so the caller passes the number from the module that owns it',
  ]);
  expect(problemsOf(COPY_PATH, `const note = \`até \${day} de dezembro de 2026\`;`)).toStrictEqual([
    'source/copy.ts:1 writes the number 2026 in the copy, take it as a parameter so the caller passes the number from the module that owns it',
  ]);
  expect(problemsOf(COPY_PATH, "const discount = '50% OFF';")).toStrictEqual([
    'source/copy.ts:1 writes the number 50 in the copy, take it as a parameter so the caller passes the number from the module that owns it',
  ]);
  expect(
    problemsOf(COPY_PATH, `const note = \`Garantia de \${countedText(dayCount, 'dia', 'dias')}\`;`),
  ).toStrictEqual([]);
});

test('a paper size, a law article, an ordinal, and 100% stay in the copy', () => {
  expect(problemsOf(COPY_PATH, "const paper = 'Em folha A4.';")).toStrictEqual([]);
  expect(
    problemsOf(COPY_PATH, "const rights = 'Pela Lei Geral de Proteção de Dados, artigo 18.';"),
  ).toStrictEqual([]);
  expect(
    problemsOf(
      COPY_PATH,
      "const rule = 'Lei 9.514/1997, art. 27, § 2º, e CPC 891. Ex.: 1.234,56';",
    ),
  ).toStrictEqual([]);
  expect(problemsOf(COPY_PATH, "const place = 'O 1º lugar';")).toStrictEqual([]);
  expect(problemsOf(COPY_PATH, "const footer = 'Folheto 100% digital';")).toStrictEqual([]);
});

test('only the copy file is checked', () => {
  expect(problemsOf('source/price-phase.ts', "const day = '24';")).toStrictEqual([]);
});

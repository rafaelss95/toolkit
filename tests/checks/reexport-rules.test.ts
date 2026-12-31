import { expect, test } from 'vitest';
import { reexportProblems } from '#source/checks/reexport-rules';
import { parsedSource } from '#source/checks/syntax-tree';
import { defaultConfiguration } from '#source/configuration';

function problemsOf(
  text: string,
  reexportPaths: ReadonlyArray<string> = [],
): ReadonlyArray<string> {
  return reexportProblems('/shop', parsedSource('/shop/source/contract/grapes.ts', text), {
    ...defaultConfiguration(),
    reexportPaths,
  });
}

test.each([
  "export { pick } from '#source/harvest';",
  "export type { Grape } from '#source/harvest';",
  "export * from '#source/harvest';",
  "export * as harvest from '#source/harvest';",
  "import { pick } from '#source/harvest'; export { pick };",
  "import { pick } from '#source/harvest'; export { pick as pickGrapes };",
  "import * as harvest from '#source/harvest'; export { harvest };",
  "import harvest from '#source/harvest'; export { harvest };",
  "import { pick } from '#source/harvest'; export default pick;",
])('a file does not pass on what another file exports: %s', (text) => {
  expect(problemsOf(text)).toStrictEqual([
    '/shop/source/contract/grapes.ts:1 exports what another file owns, import it from that file where it is used',
  ]);
});

test.each([
  "import { pick } from '#source/harvest'; export const grapes = pick();",
  'const grapes = 1; export { grapes };',
  'export function pick(): void {}',
  'export {};',
  'const grapes = 1; export default grapes;',
])('a file exports what it owns: %s', (text) => {
  expect(problemsOf(text)).toStrictEqual([]);
});

test('a file or a folder that the project names is the entry to others', () => {
  const text = "export { pick } from '#source/harvest';";
  expect(problemsOf(text, ['source/contract'])).toStrictEqual([]);
  expect(problemsOf(text, ['source/contract/grapes.ts'])).toStrictEqual([]);
  expect(problemsOf(text, ['source/con', 'grapes'])).toHaveLength(1);
});

test('a folder around the project never opens the project', () => {
  const source = parsedSource(
    '/contract/shop/grapes.ts',
    "export { pick } from '#source/harvest';",
  );
  const settings = { ...defaultConfiguration(), reexportPaths: ['contract'] };
  expect(reexportProblems('/contract/shop', source, settings)).toHaveLength(1);
});

import { expect, test } from 'vitest';
import { importPathProblems } from '#source/checks/import-path-rules';
import { writeTree } from '#tests/temporary-files';

function problemsOf(
  imports: Readonly<Record<string, unknown>>,
  compilerOptions: Readonly<Record<string, unknown>>,
): ReadonlyArray<string> {
  return importPathProblems(
    writeTree({
      'package.json': JSON.stringify({ imports }),
      'tsconfig.json': `{\n  // shared\n  "compilerOptions": ${JSON.stringify(compilerOptions)}\n}\n`,
    }),
  );
}

test('the same import name leads to the same place for Node and for TypeScript', () => {
  const imports = { '#client': { browser: './client.ts' }, '#source/*': './source/*' };
  expect(
    problemsOf(imports, { paths: { '#source/*': ['./source/*'], 'grapes/*': ['./grapes/*'] } }),
  ).toStrictEqual([]);
  expect(
    problemsOf(
      { '#source/*': './source/*', '#styles/*': './src/styles/*' },
      { paths: { '#source/*': ['./src/*'], '#tests/*': ['./tests/*'] } },
    ),
  ).toStrictEqual([
    'tsconfig.json does not read #source/* from the same place as package.json, set its path to ["./source/*"]',
    'tsconfig.json does not read #styles/* from the same place as package.json, set its path to ["./src/styles/*"]',
    'tsconfig.json has a path #tests/* that package.json does not import, add it to imports',
  ]);
});

test('a project that names its imports in one file only has nothing to compare', () => {
  expect(problemsOf({ '#source/*': './source/*' }, {})).toStrictEqual([]);
  expect(importPathProblems(writeTree({ 'package.json': '{}' }))).toStrictEqual([]);
  expect(importPathProblems(writeTree({ 'tsconfig.json': '{}' }))).toStrictEqual([]);
});

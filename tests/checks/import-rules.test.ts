import { join } from 'node:path';
import { expect, test } from 'vitest';
import { importCycleProblems, relativeImportProblems } from '#source/checks/import-rules';
import { writeTree } from '#tests/temporary-files';

test('imports use package subpaths and do not form a cycle', () => {
  expect(relativeImportProblems('a.ts', ['import { b } from "', './b.ts";\n'].join(''))).toEqual([
    'a.ts uses a relative import ./b.ts',
  ]);
  expect(relativeImportProblems('a.css', ['@import "', '../base.css";\n'].join(''))).toEqual([
    'a.css uses a relative import ../base.css',
  ]);
  expect(relativeImportProblems('a.ts', 'import { b } from "#source/b";\n')).toEqual([]);
  const root = writeTree({
    'package.json': JSON.stringify({ imports: { '#source/*': './source/*' } }),
    'source/a.ts': 'import { b } from "#source/b";\nimport { c } from "#source/missing";\n',
    'source/b.ts': 'import { a } from "#source/a";\nimport x from "#other/x";\n',
    'source/c.ts': 'import { a } from "#source/a";\n',
    'tests/d.ts': 'import { a } from "#source/a";\n',
  });
  const sourceTexts = ['source/a.ts', 'source/b.ts', 'source/c.ts', 'tests/d.ts'].map((path) => ({
    filePath: join(root, path),
    text: '',
  }));
  expect(importCycleProblems(root, sourceTexts)).toEqual([]);
  const withTexts = [
    { filePath: join(root, 'source/a.ts'), text: 'import { b } from "#source/b";\n' },
    { filePath: join(root, 'source/b.ts'), text: 'import { a } from "#source/a";\n' },
    { filePath: join(root, 'source/c.ts'), text: 'import { a } from "#source/a";\n' },
  ];
  expect(importCycleProblems(root, withTexts)).toEqual([
    'import cycle: source/a.ts -> source/b.ts -> source/a.ts',
  ]);
  expect(importCycleProblems(writeTree({ 'a.ts': '' }), withTexts)).toEqual([]);
  expect(importCycleProblems(writeTree({ 'package.json': '{}' }), withTexts)).toEqual([]);
});

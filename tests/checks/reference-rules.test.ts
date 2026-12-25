import { expect, test } from 'vitest';
import { referenceProblems } from '#source/checks/reference-rules';

const REQUIREMENT = ['FR', '30'].join('-');

test('decision and requirement references stay in the docs', () => {
  expect(referenceProblems('source/lots.ts', `const a = 1;\n// ${REQUIREMENT}\n`)).toStrictEqual([
    'source/lots.ts:2 names a decision or requirement, keep those references in the docs',
  ]);
  expect(referenceProblems('source/lots.ts', 'const a = 1;\n')).toStrictEqual([]);
  expect(referenceProblems('docs/product.md', REQUIREMENT)).toStrictEqual([]);
  expect(referenceProblems('image.png', REQUIREMENT)).toStrictEqual([]);
});

import { expect, test } from 'vitest';
import { referenceProblems } from '#source/checks/reference-rules';

const REQUIREMENT = ['FR', '30'].join('-');

test('decision and requirement references stay in the docs', () => {
  expect(referenceProblems('source/lots.ts', `const a = 1;\n// ${REQUIREMENT}\n`)).toEqual([
    'source/lots.ts:2 names a decision or requirement, keep those references in the docs',
  ]);
  expect(referenceProblems('source/lots.ts', 'const a = 1;\n')).toEqual([]);
  expect(referenceProblems('docs/product.md', REQUIREMENT)).toEqual([]);
  expect(referenceProblems('image.png', REQUIREMENT)).toEqual([]);
});

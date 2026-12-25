import { expect, test } from 'vitest';
import { vocabularyProblems } from '#source/checks/vocabulary-rules';

const DEVICE = ['apa', 'relho'].join('');
const DEVICES = `${DEVICE}s`;

test('the interface says dispositivo', () => {
  const text = `export const a = 'Use o ${DEVICE} e outro ${DEVICE} ou dois ${DEVICES}';\n`;
  expect(vocabularyProblems('source/copy.ts', text)).toStrictEqual([
    `source/copy.ts says ${DEVICE}, write dispositivo`,
    `source/copy.ts says ${DEVICES}, write dispositivos`,
  ]);
  expect(vocabularyProblems('source/copy.ts', "export const a = 'dispositivo';\n")).toStrictEqual(
    [],
  );
  expect(vocabularyProblems('source/checks/vocabulary-rules.ts', DEVICE)).toStrictEqual([]);
  expect(vocabularyProblems('docs/coding-standards.md', DEVICE)).toStrictEqual([]);
  expect(vocabularyProblems('image.png', DEVICE)).toStrictEqual([]);
});

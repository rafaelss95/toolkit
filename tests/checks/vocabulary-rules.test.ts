import { expect, test } from 'vitest';
import { vocabularyProblems } from '#source/checks/vocabulary-rules';

const device = ['apa', 'relho'].join('');
const devices = `${device}s`;

test('the interface says dispositivo', () => {
  const text = `export const a = 'Use o ${device} e outro ${device} ou dois ${devices}';\n`;
  expect(vocabularyProblems('source/copy.ts', text)).toEqual([
    `source/copy.ts says ${device}, write dispositivo`,
    `source/copy.ts says ${devices}, write dispositivos`,
  ]);
  expect(vocabularyProblems('source/copy.ts', "export const a = 'dispositivo';\n")).toEqual([]);
  expect(vocabularyProblems('source/checks/vocabulary-rules.ts', device)).toEqual([]);
  expect(vocabularyProblems('docs/coding-standards.md', device)).toEqual([]);
  expect(vocabularyProblems('image.png', device)).toEqual([]);
});

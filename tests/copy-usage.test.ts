import { expect, test } from 'vitest';
import { usedCopyText } from '#source/copy-usage';

const objectNames = ['bookCopy', 'copy'] as const;
const COPY_TEXT = [
  'export const copy = {',
  '  text: {',
  "    giftHeading: 'Presentes',",
  "    snowLabel: 'Neve',",
  "    treeLabel: 'Árvore',",
  '  },',
  '} as const;',
  'export const bookCopy = {',
  '  text: {',
  "    coverTitle: 'Capa',",
  '  },',
  '} as const;',
  'export function giftCount(count: number): string {',
  ['  return `', '$', '{String(count)} presentes`;'].join(''),
  '}',
  'export function treeCount(count: number): string {',
  ['  return `', '$', '{String(count)} árvores`;'].join(''),
  '}',
  '',
].join('\n');

test('only the copy a consumer uses counts', () => {
  const consumerText = [
    'show(copy.text.giftHeading);',
    "const label = names['treeLabel'];",
    'show(giftCount(2));',
  ].join('\n');
  const usedText = usedCopyText(COPY_TEXT, consumerText, objectNames);
  expect(usedText).toContain("giftHeading: 'Presentes'");
  expect(usedText).toContain("treeLabel: 'Árvore'");
  expect(usedText).toContain('function giftCount');
  expect(usedText).not.toContain('snowLabel');
  expect(usedText).not.toContain('coverTitle');
  expect(usedText).not.toContain('treeCount');
});

test('editing copy that no consumer uses keeps the used copy the same', () => {
  const consumerText = 'show(bookCopy.text.coverTitle);';
  const editedText = COPY_TEXT.replace("snowLabel: 'Neve'", "snowLabel: 'Neve fofa'");
  expect(usedCopyText(editedText, consumerText, objectNames)).toBe(
    usedCopyText(COPY_TEXT, consumerText, objectNames),
  );
  const retitledText = COPY_TEXT.replace("coverTitle: 'Capa'", "coverTitle: 'Capa nova'");
  expect(usedCopyText(retitledText, consumerText, objectNames)).not.toBe(
    usedCopyText(COPY_TEXT, consumerText, objectNames),
  );
});

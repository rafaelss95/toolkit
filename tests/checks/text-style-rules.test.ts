import { expect, test } from 'vitest';
import { parsedSource } from '#source/checks/syntax-tree';
import { textStyleProblems } from '#source/checks/text-style-rules';

function problemsOf(text: string, filePath = 'source/card.ts'): ReadonlyArray<string> {
  return textStyleProblems(parsedSource(filePath, text));
}

test.each([
  ['const card = \'<p style="color: gold">Grapes</p>\';', 'color: gold'],
  ["const card = \"<p class='card' style='color: gold;'>Grapes</p>\";", 'color: gold'],
  ['const card = `<p style="color: gold">Grapes</p>`;', 'color: gold'],
  ["const card = '<p style=color:gold>Grapes</p>';", 'color:gold'],
  ['const card = \'<p title="a > b" style="color: gold">Grapes</p>\';', 'color: gold'],
  ['const card = \'<template><p style="color: gold"></p></template>\';', 'color: gold'],
  ['const card = \'<tr style="color: gold"></tr>\';', 'color: gold'],
  [
    `const card = \`<p id="\${name}" style="left: \${left}px; color: gold">Grapes</p>\`;`,
    'color: gold',
  ],
])('markup written as text has no fixed style: %s', (text, declaration) => {
  expect(problemsOf(text)).toStrictEqual([
    `source/card.ts:1 writes the fixed style ${declaration} in markup, move it to a class`,
  ]);
});

test.each([
  `const card = \`<p style="left: \${left}px; --gap: \${gap}px">Grapes</p>\`;`,
  `const card = \`<p style="\${CARD_STYLE}">Grapes</p>\`;`,
  'const card = \'<p class="card" data-style="gold">Grapes</p>\';',
  `const card = '<p title="a style=color:gold">Grapes</p>';`,
  `const card = \`<p style="background: url('data:image/svg+xml;utf8,\${svg}')">Grapes</p>\`;`,
  'const query = \'style="color: gold"\';',
])('a value worked out while the page runs stays in the markup: %s', (text) => {
  expect(problemsOf(text)).toStrictEqual([]);
});

test('a test can write any markup', () => {
  const text = 'const card = \'<p style="color: gold">Grapes</p>\';';
  expect(problemsOf(text, 'tests/card.test.ts')).toStrictEqual([]);
});

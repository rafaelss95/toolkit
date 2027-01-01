import { expect, test } from 'vitest';
import { scriptElementProblems } from '#source/checks/script-element-rules';

const PAGE_SCRIPT = '/shop/src/scripts/menu.ts';

function problemsOf(filePath: string, lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return scriptElementProblems('/shop', filePath, lines.join('\n'));
}

test('a script finds its elements by data-part and clones new ones', () => {
  expect(
    problemsOf(PAGE_SCRIPT, [
      "document.querySelector('.menu-item');",
      "button.closest('li.open > a');",
      'list.querySelector(\'[data-part="item"].active\');',
      "document.getElementsByTagName('menu');",
      "document.createElement('li');",
      "list.innerHTML += '<li>Grapes</li>';",
    ]),
  ).toStrictEqual([
    '/shop/src/scripts/menu.ts looks for .menu-item by its class, use a data-part',
    '/shop/src/scripts/menu.ts looks for li.open > a by its class, use a data-part',
    '/shop/src/scripts/menu.ts looks for [data-part="item"].active by its class, use a data-part',
    '/shop/src/scripts/menu.ts uses getElementsByTagName, use querySelector with a data-part',
    '/shop/src/scripts/menu.ts makes a <li> in a script, clone it from a <template>',
    '/shop/src/scripts/menu.ts writes markup as text in a script, clone it from a <template>',
  ]);
  expect(
    problemsOf('/shop/src/components/Menu.astro', [
      '<ul></ul>',
      '<script>',
      "  document.querySelector('.menu');",
      '</script>',
    ]),
  ).toStrictEqual([
    '/shop/src/components/Menu.astro looks for .menu by its class, use a data-part',
  ]);
});

test('a data-part, a canvas, a comparison, markup, and code outside the page are left alone', () => {
  expect(
    problemsOf(PAGE_SCRIPT, [
      'document.querySelector(\'[data-part="menu"] a[href$=".pdf"]\');',
      "document.createElement('canvas').getContext('2d');",
      "const isEmpty = list.innerHTML === '';",
    ]),
  ).toStrictEqual([]);
  const lookupLines = ["document.querySelector('.menu');"];
  expect(problemsOf('/shop/tests/menu.test.ts', lookupLines)).toStrictEqual([]);
  expect(problemsOf('/shop/src/styles/menu.css', lookupLines)).toStrictEqual([]);
});

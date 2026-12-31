import { expect, test } from 'vitest';
import { testLookupProblems } from '#source/checks/test-lookup-rules';

const style = { filePath: 'src/card.css', text: '.card:hover, .list .toast { gap: 1rem; }' };
const TEST_PATH = 'tests/card.test.ts';

function problemsOf(text: string, filePath = TEST_PATH): ReadonlyArray<string> {
  return testLookupProblems([style, { filePath, text }]);
}

test.each([
  ["document.querySelector('main');", 'querySelector'],
  ["list.querySelectorAll<HTMLElement>('[data-part]');", 'querySelectorAll'],
  ["document.getElementsByName('card');", 'getElementsByName'],
  ["document.getElementsByClassName('card');", 'getElementsByClassName'],
  ["button?.closest('li');", 'closest'],
])('a test does not look through the document: %s', (text, name) => {
  expect(problemsOf(text)).toStrictEqual([
    `tests/card.test.ts:1 looks through the document with ${name}, find it by its role, text, or data-part`,
  ]);
});

test.each([
  "page.locator('.other');",
  "page.locator('main #grapes');",
  'page.locator(\'[class="card"]\');',
  "page.locator('p[id^=grapes]');",
  "page.locator('[class]');",
  'expect(html).toContain(\'<p id="card">\');',
  "page.locator('css=.other');",
  "page.locator('main >> css= .other');",
  `page.locator(\`.\${name}\`);`,
  `page.locator(\`.card-\${name}\`);`,
  "dialog.matches('.other');",
  "controlsMatching('.card');",
  "controlsMatching('[data-part] > .toast');",
  'expect(html).toContain(\'<p class="card">\');',
  'html.match(/class="card"/gu);',
])('a test does not look for a class or an id: %s', (text) => {
  expect(problemsOf(text)).toStrictEqual([
    'tests/card.test.ts:1 looks for an element by its class or id, find it by its role, text, or data-part',
  ]);
});

test.each([
  "page.getByRole('button', { name: 'Buy' });",
  'page.locator(\'[data-part="card.first"]\');',
  "dialog.matches(':popover-open');",
  "expect(card.classList.contains('card')).toBe(true);",
  "readFile('.env');",
  "page.getByText('.card');",
  'expect(html).toContain(\'<p data-id="card">\');',
  "expect(address).toContain('?id=card');",
  'expect(html).toContain(\'<p data-class="card">\');',
  "checkStyle('.card { gap: 1rem; }');",
  'const page = { querySelector: (selector: string) => parts.get(selector) };',
  "rows[0]('grapes');",
])('a test finds a part the way a person does, and reads its state: %s', (text) => {
  expect(problemsOf(text)).toStrictEqual([]);
});

test('only a test is read', () => {
  expect(problemsOf("document.querySelector('.card');", 'src/card.ts')).toStrictEqual([]);
});

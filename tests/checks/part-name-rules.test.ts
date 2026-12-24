import { expect, test } from 'vitest';
import { partNameProblems } from '#source/checks/part-name-rules';

const helperFile = {
  filePath: 'src/scripts/elements.ts',
  text: [
    'export function partSelector(name: string): string {',
    `  return \`[data-part="\${name}"]\`;`,
    '}',
    'export function closestPart(start: Element, name: string): Element | null {',
    '  return start.closest(partSelector(name));',
    '}',
    '',
  ].join('\n'),
};

function problemsOf(files: Readonly<Record<string, string>>): ReadonlyArray<string> {
  const sourceTexts = Object.entries(files).map(([filePath, text]) => ({ filePath, text }));
  return partNameProblems([helperFile, ...sourceTexts]);
}

function problemText(place: string, name: string): string {
  return `${place} looks for the part ${name}, which nothing writes in a data-part, use the name the markup has now or remove it`;
}

test('a script, a style, and a browser test look for a part under the name the markup has', () => {
  expect(
    problemsOf({
      'src/components/Menu.astro': [
        '---',
        '---',
        '<nav class="menu" data-part="site-menu"></nav>',
        '<script>',
        '  document.querySelector(\'[data-part="menu"]\');',
        '</script>',
        '',
      ].join('\n'),
      'src/components/Notice.astro': "---\n---\n<style>\n  [data-part='menu'] {\n  }\n</style>\n",
      'src/scripts/menu.ts': "\nclosestPart(link, 'menu');\nclosestPart(link, 'site-menu');\n",
      'src/styles/menu.css': '[data-part=menu] {\n}\n',
      'tests/browser/menu.spec.ts': `page.locator(\`[data-part="\${name}"] [data-part="menu"]\`);\npage.locator('[data-part="menu"]');\n`,
      'tests/browser/steps.ts': 'page.locator(\'[data-part="site-menu"]\');\n',
    }),
  ).toEqual([
    problemText('src/components/Menu.astro:5', 'menu'),
    problemText('src/scripts/menu.ts:2', 'menu'),
    problemText('tests/browser/menu.spec.ts:1', 'menu'),
    problemText('src/components/Notice.astro:4', 'menu'),
    problemText('src/styles/menu.css:1', 'menu'),
  ]);
});

test('a part gets its name from a prop, a script, a drawing, a template, or the data', () => {
  const lookups = ['card-row', 'fast-seal', 'girls-luxury-kit', 'leaf', 'price-card', 'size-2'];
  expect(
    problemsOf({
      'data/products.sql': "INSERT INTO products (id) VALUES ('girlsLuxuryKit');\n",
      'public/tree.svg': '<svg><g data-part="leaf"></g></svg>\n',
      'src/components/Offer.astro': `---\n---\n<Card part="price-card" /><Size part={\`size-\${number}\`} /><Row part={isRow ? 'card-row' : null} />\n`,
      'src/scripts/seal.ts': "seal.dataset.part = 'fast-seal';\n",
      'tests/browser/offer.spec.ts': lookups
        .map((name) => `page.locator('[data-part="${name}"]');\n`)
        .join(''),
    }),
  ).toEqual([]);
});

test('a name that is only compared, looked up, or a class is not written', () => {
  expect(
    problemsOf({
      'src/components/Menu.astro': '---\n---\n<nav class="menu"></nav>\n',
      'src/scripts/menu.ts': [
        "if (link.dataset.part === 'menu') {",
        "  closestPart(link, 'menu');",
        '}',
        '',
      ].join('\n'),
    }),
  ).toEqual([problemText('src/scripts/menu.ts:2', 'menu')]);
});

test('a test that builds its own page writes the parts of it', () => {
  expect(
    problemsOf({
      'tests/browser/card.spec.ts':
        'page.setContent(\'<p data-part="card"></p>\');\npage.locator(\'[data-part="card"]\');\n',
    }),
  ).toEqual([]);
});

test('a unit test holds selectors as text, and two functions of one name are no helper', () => {
  expect(
    problemsOf({
      'src/scripts/opener.ts':
        'function opened(name: string): Element | null {\n  return document.querySelector(partSelector(name));\n}\n',
      'tests/browser/steps.ts':
        "function opened(name: string): Page {\n  return pages[name];\n}\nopened('home');\n",
      'tests/rules.test.ts': 'rule(\'[data-part="old"]\');\n',
    }),
  ).toEqual([]);
});

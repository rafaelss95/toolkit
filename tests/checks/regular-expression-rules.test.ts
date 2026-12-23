import { expect, test } from 'vitest';
import { regularExpressionProblems } from '#source/checks/regular-expression-rules';
import { parsedSource } from '#source/checks/syntax-tree';

function problems(filePath: string, lines: ReadonlyArray<string>): ReadonlyArray<string> {
  return regularExpressionProblems(filePath, parsedSource(filePath, `${lines.join('\n')}\n`));
}

test('a regular expression inside a function is found', () => {
  expect(
    problems('slug.ts', [
      'function slug(text: string): string {',
      '  const pattern = /[^a-z]+/gu;',
      "  return text.replaceAll(pattern, '-').split(/-/u).filter((part) => /^a/u.test(part)).join();",
      '}',
      "const isPort = (text: string): boolean => new RegExp('^[0-9]+$', 'u').test(text);",
    ]),
  ).toEqual([
    'slug.ts writes the regular expression /[^a-z]+/gu inside a function, name it in a const at the top level',
    'slug.ts writes the regular expression /-/u inside a function, name it in a const at the top level',
    'slug.ts writes the regular expression /^a/u inside a function, name it in a const at the top level',
    "slug.ts writes the regular expression new RegExp('^[0-9]+$', 'u') inside a function, name it in a const at the top level",
  ]);
});

test('a regular expression at the top level, built from a value, or in a test passes', () => {
  expect(
    problems('slug.ts', [
      'const DASH_PATTERN = /-/u;',
      'const patterns = [/a/u, /b/u];',
      'function named(name: string): RegExp {',
      `  return new RegExp(\`^\${name}$\`, 'u');`,
      '}',
    ]),
  ).toEqual([]);
  expect(
    problems('slug.test.ts', ['test("slug", () => { expect(slug).toMatch(/a/u); });']),
  ).toEqual([]);
});

test('a function that goes to the page as text keeps its regular expressions', () => {
  expect(
    problems('page.ts', [
      'async function read(page: Page): Promise<void> {',
      '  await page.evaluate(names);',
      '  await page.evaluate(() => /a/u.test(document.title));',
      '  await page.$eval("h1", heading);',
      '}',
      'function names(): ReadonlyArray<string> {',
      '  const clean = (text: string): string => text.replaceAll(/b/gu, "");',
      '  return [clean(document.title)];',
      '}',
      'function heading(title: Element): boolean { return /e/u.test(title.id); }',
      'function paint(): void { /c/u.test(document.title); }',
      'const script = String(paint);',
      'const start = (): void => { /d/u.test(document.title); };',
      'const startScript = start.toString();',
    ]),
  ).toEqual([]);
});

test('a function given to the page as data is not taken for the one that goes as text', () => {
  expect(
    problems('page.ts', [
      'async function read(page: Page): Promise<void> { await page.evaluate(names, clean); }',
      'function clean(text: string): string { return text.replaceAll(/b/gu, ""); }',
    ]),
  ).toEqual([
    'page.ts writes the regular expression /b/gu inside a function, name it in a const at the top level',
  ]);
});

test('a call of test or exec on a top level expression that keeps its place is found', () => {
  expect(
    problems('place.ts', [
      'const DASH_PATTERN = /-/gu;',
      'const START_PATTERN = /-/uy;',
      String.raw`const WORD_PATTERN = /g\/y/iu;`,
      'const hasDash = DASH_PATTERN.test(text);',
      'const start = START_PATTERN.exec(text);',
      'const word = WORD_PATTERN.exec(text);',
      'const dashes = text.matchAll(DASH_PATTERN);',
      'const NAME_PATTERN = new RegExp(source, "gu");',
      'const hasName = NAME_PATTERN.test(text);',
    ]),
  ).toEqual([
    'place.ts calls test on DASH_PATTERN, which keeps the place of its last match, remove its g or y flag',
    'place.ts calls exec on START_PATTERN, which keeps the place of its last match, remove its g or y flag',
    'place.ts calls test on NAME_PATTERN, which keeps the place of its last match, remove its g or y flag',
  ]);
});

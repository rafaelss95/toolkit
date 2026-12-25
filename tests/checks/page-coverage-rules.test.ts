import { join } from 'node:path';
import { expect, test } from 'vitest';
import { readSourceTexts } from '#source/checks/files';
import { pageCoverageProblems } from '#source/checks/page-coverage-rules';
import { writeTree } from '#tests/temporary-files';

const LOCKED_TEXT = '\0GITCRYPT\0sealed';
const PAGE = '---\n---\n<h1>Grapes</h1>\n';
const PACKAGE_FILE = '{ "imports": { "#layouts/*": "./src/layouts/*" } }';
const SECRET_PAGE =
  "---\nimport GameLayout from '#layouts/GameLayout.astro';\n---\n<GameLayout />\n";
const secretSite = {
  'package.json': PACKAGE_FILE,
  'src/layouts/GameLayout.astro': '<meta content="noindex" name="robots" />\n<slot />\n',
  'src/pages/game/[key]/index.astro': SECRET_PAGE,
  'src/pages/index.astro': PAGE,
} as const;

function problemsOf(files: Readonly<Record<string, string>>): ReadonlyArray<string> {
  const root = writeTree(files);
  return pageCoverageProblems(root, readSourceTexts(root)).map((problem) =>
    problem.replace(join(root, '/'), ''),
  );
}

function settingsOf(paths: ReadonlyArray<string>): string {
  return JSON.stringify({ pages: paths.map((path) => ({ path })) });
}

test('every page has an address that the checks open', () => {
  expect(
    problemsOf({
      'src/pages/index.astro': PAGE,
      'src/pages/labels/[slug].astro': PAGE,
      'src/pages/labels/index.astro': PAGE,
      'src/pages/privacy.astro': PAGE,
      'toolkit.config.json': settingsOf(['/labels/']),
    }),
  ).toStrictEqual([
    'src/pages/index.astro is a page that no check opens, add its address / to pages in toolkit.config.json',
    'src/pages/labels/[slug].astro is a page that no check opens, add one address of /labels/[slug], with a real value in the brackets, to pages in toolkit.config.json',
    'src/pages/privacy.astro is a page that no check opens, add its address /privacy to pages in toolkit.config.json',
  ]);
});

test('an address opens a page with any value in its brackets', () => {
  expect(
    problemsOf({
      'src/pages/[...path].astro': PAGE,
      'src/pages/labels/[slug].astro': PAGE,
      'src/pages/privacy.astro': PAGE,
      'src/pages/promoção.astro': PAGE,
      'toolkit.config.json': settingsOf([
        '/',
        '/labels/basic-kit?size=2#prices',
        '/privacy/',
        '/promoção',
      ]),
    }),
  ).toStrictEqual([]);
});

test('an address with a page of its own does not open the page with brackets beside it', () => {
  const files = { 'src/pages/labels/[slug].astro': PAGE, 'src/pages/labels/all.astro': PAGE };
  const [problem, ...others] = problemsOf({
    ...files,
    'toolkit.config.json': settingsOf(['/labels/all']),
  });
  expect(problem).toContain('src/pages/labels/[slug].astro is a page that no check opens');
  expect(others).toStrictEqual([]);
});

test('an address opens only the most exact page that fits it', () => {
  const [problem, ...others] = problemsOf({
    'src/pages/[...path].astro': PAGE,
    'src/pages/labels/[slug].astro': PAGE,
    'src/pages/labels/[slug]s.astro': PAGE,
    'src/pages/labels/kit-[size].astro': PAGE,
    'toolkit.config.json': settingsOf(['/labels/basic', '/labels/kit-small', '/labels/stickers']),
  });
  expect(problem).toContain('src/pages/[...path].astro is a page that no check opens');
  expect(others).toStrictEqual([]);
});

test('a page in Markdown or plain HTML needs an address too', () => {
  expect(
    problemsOf({
      'src/pages/404.md': '# Lost\n',
      'src/pages/care.mdx': '# Care\n',
      'src/pages/map.html': PAGE,
      'src/pages/terms.md': '---\ntitle: Terms\n---\n# Terms\n',
      'toolkit.config.json': settingsOf(['/map']),
    }),
  ).toStrictEqual([
    'src/pages/care.mdx is a page that no check opens, add its address /care to pages in toolkit.config.json',
    'src/pages/terms.md is a page that no check opens, add its address /terms to pages in toolkit.config.json',
  ]);
});

test('a redirect, an error page, a private file, and another file are no pages to open', () => {
  expect(
    problemsOf({
      'src/pages/404.astro': PAGE,
      'src/pages/_draft.astro': PAGE,
      'src/pages/_parts/card.astro': PAGE,
      'src/pages/index.astro': PAGE,
      'src/pages/moved.astro': "---\nreturn Astro.redirect('/');\n---\n",
      'src/pages/old.astro': '<meta content="0; url=/" http-equiv="refresh" />\n',
      'src/pages/robots.txt.ts': 'export const GET = robots;\n',
      'src/sections/Hero.astro': PAGE,
    }),
  ).toStrictEqual([]);
});

test('a page of the open secret file counts, and its address stays out of the problem', () => {
  const files = { ...secretSite, 'src/pages/club/[key].astro': PAGE };
  expect(
    problemsOf({ ...files, 'toolkit.secret.json': settingsOf(['/club/hidden', '/game/hidden/']) }),
  ).toStrictEqual([]);
  const problems = problemsOf({ ...files, 'toolkit.secret.json': settingsOf(['/game/hidden/']) });
  expect(problems).toHaveLength(1);
  expect(problems.join('\n')).toContain(
    'add one address of /club/[key], with a real value in the brackets, to pages in toolkit.config.json, or in toolkit.secret.json when the address is secret',
  );
  expect(problems.join('\n')).not.toContain('hidden');
});

test('a page may sit only in a secret file that is locked or leaves it out', () => {
  expect(
    problemsOf({
      ...secretSite,
      'src/pages/club/[key].astro': PAGE,
      'toolkit.secret.json': LOCKED_TEXT,
    }),
  ).toStrictEqual([]);
  expect(problemsOf({ ...secretSite, 'toolkit.secret.json': '{}' })).toStrictEqual([]);
});

test('a page out of the search that hides no address still needs a check', () => {
  const thanksPage = { 'src/pages/thanks.astro': SECRET_PAGE, 'toolkit.secret.json': '{}' };
  expect(problemsOf({ ...secretSite, ...thanksPage })).toHaveLength(1);
  expect(problemsOf(secretSite)).toHaveLength(1);
});

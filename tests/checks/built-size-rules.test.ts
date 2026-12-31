import { randomBytes } from 'node:crypto';
import { expect, test } from 'vitest';
import type { BuiltFile } from '#source/checks/built-file-rules';
import { builtSizeProblems } from '#source/checks/built-size-rules';

const HEAVY_IN_BYTES = 3000;
const heavy = randomBytes(HEAVY_IN_BYTES);
const pageScripts = { files: [], kilobytes: 4, name: 'The first screen', page: 'index.html' };
const style = { files: ['assets/main-*.css'], kilobytes: 2, name: 'The style', page: null };
const PAGE = [
  '<script src="/assets/main-1.js"></script>',
  "<link href='/assets/start-1.js' rel='modulepreload'>",
  '<script src="//example.com/far.js"></script>',
].join('');

function builtFiles(contents: Readonly<Record<string, Buffer | string>>): ReadonlyArray<BuiltFile> {
  return Object.entries(contents).map(([path, content]) => ({
    path,
    read: () => Buffer.from(content),
  }));
}

test('the scripts of a page count together, and a later one does not', () => {
  const light = { 'assets/later-1.js': heavy, 'assets/main-1.js': heavy, 'index.html': PAGE };
  expect(builtSizeProblems(builtFiles(light), [pageScripts])).toStrictEqual([]);
  expect(
    builtSizeProblems(builtFiles({ ...light, 'assets/start-1.js': heavy }), [pageScripts]),
  ).toStrictEqual(['The first screen takes 6 kilobytes compressed, more than 4']);
});

test('a script counts by the file it loads, and a link to a script does not', () => {
  const page = [
    '<script src="/assets/main-1.js?v=1"></script>',
    '<script src="../assets/start-1.js"></script>',
    '<link as="script" href="/assets/next%201.js" rel="preload">',
  ].join('');
  const other = [
    '<a href="/assets/main-1.js">Code</a>',
    '<link href="/assets/main-1.js" rel="prefetch">',
    '<script data-src="/assets/main-1.js"></script>',
    '<script src="/assets/small.js"></script>',
    '<script src="/assets/%zz.js"></script>',
  ].join('');
  const scripts = {
    'assets/main-1.js': heavy,
    'assets/next 1.js': heavy,
    'assets/small.js': '',
    'assets/start-1.js': heavy,
  };
  const limit = { ...pageScripts, page: 'guest/index.html' };
  expect(
    builtSizeProblems(builtFiles({ ...scripts, 'guest/index.html': page }), [limit]),
  ).toStrictEqual(['The first screen takes 9 kilobytes compressed, more than 4']);
  expect(
    builtSizeProblems(builtFiles({ ...scripts, 'guest/index.html': other }), [limit]),
  ).toStrictEqual([]);
});

test('a script counts what it imports at once', () => {
  const here = '.';
  const files = builtFiles({
    'assets/chunk.js': `export * from '${here}/deep.js'; import '${here}/chunk.js'; import 'far.js'; import '${here}/look.css';`,
    'assets/deep.js': `/*${heavy.toString('hex')}*/`,
    'assets/far.js': heavy,
    'assets/look.css': heavy,
    'assets/main.js': `import{a}from'${here}/chunk.js';import'https://example.com/a.js';`,
    'index.html': '<script src="/assets/main.js" type="module"></script>',
  });
  expect(builtSizeProblems(files, [{ ...pageScripts, kilobytes: 3 }])).toStrictEqual([
    'The first screen takes 4 kilobytes compressed, more than 3',
  ]);
});

test('a script does not count what it loads later', () => {
  const files = builtFiles({
    'assets/late.js': heavy,
    'assets/main.js': "import('/assets/late.js');",
    'index.html': '<script src="/assets/main.js" type="module"></script>',
  });
  expect(builtSizeProblems(files, [{ ...pageScripts, kilobytes: 1 }])).toStrictEqual([]);
});

test('a name with a star finds the files of one folder', () => {
  expect(builtSizeProblems(builtFiles({ 'assets/main-1.css': 'p {}' }), [style])).toStrictEqual([]);
  expect(builtSizeProblems(builtFiles({ 'assets/main-1.css': heavy }), [style])).toStrictEqual([
    'The style takes 3 kilobytes compressed, more than 2',
  ]);
});

test('a limit without a file in the build fails', () => {
  const files = builtFiles({ 'assets/main-1/other.css': 'p {}', 'assets/main-1Xcss': 'p {}' });
  expect(builtSizeProblems(files, [pageScripts, style])).toStrictEqual([
    'The first screen is not in the build, so its size has no limit',
    'The style is not in the build, so its size has no limit',
  ]);
});

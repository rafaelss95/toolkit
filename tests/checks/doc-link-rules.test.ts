import { expect, test } from 'vitest';
import { docLinkProblems } from '#source/checks/doc-link-rules';

const HARVEST = [
  '# Harvest',
  '## Red & white grapes',
  '## `toolkit` in [March](soil.md)',
  '## Soil',
  '## Soil',
  '```sh',
  '# not a title',
  '```',
  '',
].join('\n\n');

function problemsOf(text: string): ReadonlyArray<string> {
  return docLinkProblems('/farm', [
    { filePath: '/farm/README.md', text: '# Farm\n' },
    { filePath: '/farm/docs/harvest.md', text: HARVEST },
    { filePath: '/farm/docs/soil.md', text },
    { filePath: '/farm/source/checks/ripe grapes.ts', text: '' },
  ]);
}

test('a link to a file, a folder, or a title that exists passes', () => {
  const links = [
    '#soil',
    '../README.md#farm',
    '../source/checks/',
    '../source/checks/ripe%20grapes.ts#L10',
    '..',
    '/docs/harvest.md',
    '<harvest.md#soil>',
    '<../source/checks/ripe grapes.ts>',
    'harvest.md "The harvest"',
    'harvest.md#red--white-grapes',
    'harvest.md#soil-1',
    'harvest.md#toolkit-in-march',
    'https://example.com/missing.md#title',
    'mailto:farm@example.com',
  ];
  expect(problemsOf(`# Soil\n\n${links.map((link) => `[a](${link})`).join('\n')}\n`)).toStrictEqual(
    [],
  );
});

test('a link to a file or a title that is gone is reported with its line', () => {
  expect(
    problemsOf('# Soil\n\n[a](vines.md) and [`b`](harvest.md#vines)\n[c](#red)\n![d](vine.png)\n'),
  ).toStrictEqual([
    'docs/soil.md:3 links to vines.md, and the repository has no such file',
    'docs/soil.md:3 links to harvest.md#vines, and that file has no such title',
    'docs/soil.md:4 links to #red, and that file has no such title',
    'docs/soil.md:5 links to vine.png, and the repository has no such file',
  ]);
});

test('every way to write a link is checked', () => {
  const links = [
    '[a](<vines.md>)',
    '[a]( vines.md )',
    '[a](vines.md "Vines")',
    '[a]: vines.md',
    '[a](harvest.md/#vines)',
    '[a](harvest.md#100%)',
    '[a](https://)',
  ];
  expect(problemsOf(links.join('\n'))).toStrictEqual([
    'docs/soil.md:1 links to vines.md, and the repository has no such file',
    'docs/soil.md:2 links to vines.md, and the repository has no such file',
    'docs/soil.md:3 links to vines.md, and the repository has no such file',
    'docs/soil.md:4 links to vines.md, and the repository has no such file',
    'docs/soil.md:5 links to harvest.md/#vines, and that file has no such title',
    'docs/soil.md:6 links to harvest.md#100%, and that file has no such title',
    'docs/soil.md:7 links to https://, which is no address',
  ]);
  expect(problemsOf('A note[^1].\n\n[^1]: vines.md\n')).toStrictEqual([]);
});

test('a repeated title takes the first number that no title has', () => {
  const text = '# Soil\n\n## Soil 1\n\n## Soil\n\n[a](#soil-2)\n[b](#soil-3)\n';
  expect(problemsOf(text)).toStrictEqual([
    'docs/soil.md:8 links to #soil-3, and that file has no such title',
  ]);
});

test('a title of a code block is no title, and a link inside code is no link', () => {
  expect(problemsOf('[a](harvest.md#not-a-title)\n')).toStrictEqual([
    'docs/soil.md:1 links to harvest.md#not-a-title, and that file has no such title',
  ]);
  expect(
    problemsOf('`[a](vines.md)`\n\n```sh\n[a](vines.md)\n```\n\n<!-- [a](vines.md) -->\n'),
  ).toStrictEqual([]);
});

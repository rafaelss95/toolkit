import { expect, test } from 'vitest';
import { proseProblems } from '#source/checks/prose-rules';

const emDashCodePoint = 0x20_14;
const longSentenceCount = 10;
const emDash = String.fromCodePoint(emDashCodePoint);

test('prose keeps short sentences and a calm voice', () => {
  const lines = [
    '# Harvest',
    '',
    `The grapes are ripe ${emDash} pick them.`,
    '',
    'The grapes are ripe; pick them.',
    '',
    'Pick the **ripe** grapes.',
    '',
    'You must NEVER pick green grapes.',
    '',
    'Fill the four baskets.',
    '',
    'Pick `pear`, `grape`, and `fig`.',
    '',
    'Write `a`, `c`, and `b` with `<!--` and `-->`.',
  ];
  expect(proseProblems('docs/harvest.md', lines.join('\n'))).toEqual([
    'docs/harvest.md:3 uses an em dash, write two sentences or a comma',
    'docs/harvest.md:5 joins two sentences with a semicolon, write two sentences',
    'docs/harvest.md:7 puts bold in the middle of a sentence',
    'docs/harvest.md:9 shouts a word in capitals',
    'docs/harvest.md:11 counts "four baskets", drop the number, because it gets old',
    'docs/harvest.md:13 lists pear, grape, fig out of order, write fig, grape, pear',
    'docs/harvest.md:15 lists a, c, b out of order, write a, b, c',
  ]);
});

test('code, links, entities, labels, and other files are left alone', () => {
  const text = [
    '- **Grapes:** red and white',
    '',
    'Run `pick; store` and read [the guide](https://example.com/a;b).',
    '',
    'Fruit&nbsp;and wine use the NATO alphabet.',
    '',
    '<!-- `pear`, `grape`, and `fig` -->',
    '',
    '```sh',
    `pick; store ${emDash} **now**`,
    '```',
    '',
  ].join('\n');
  expect(proseProblems('docs/harvest.md', text)).toEqual([]);
  expect(proseProblems('source/harvest.ts', `pick(); // ${emDash}`)).toEqual([]);
});

test('a paragraph or an item of a list stays under 500 characters', () => {
  const sentence = 'The harvest takes a whole week of work in the valley. ';
  const long = sentence.repeat(longSentenceCount).trim();
  const short = sentence.repeat(longSentenceCount - 1).trim();
  const text = [short, '', long, '', `- ${short}`, `- ${long}`, '', `| ${long} |`].join('\n');
  expect(proseProblems('docs/harvest.md', text)).toEqual([
    'docs/harvest.md has a paragraph of 539 characters, split it into parts of at most 500, "The harvest takes a whole week of work i"',
    'docs/harvest.md has a paragraph of 541 characters, split it into parts of at most 500, "- The harvest takes a whole week of work"',
  ]);
});

import { expect, test } from 'vitest';
import { unsortedLists } from '#source/checks/prose-lists';

test('a list written in a sentence follows the alphabet', () => {
  expect(
    unsortedLists(
      'Read `utm_source`, `utm_campaign`, and `utm_content` or `pear`, `Grape` or `fig`.',
    ),
  ).toStrictEqual([
    {
      items: ['utm_source', 'utm_campaign', 'utm_content'],
      sortedItems: ['utm_campaign', 'utm_content', 'utm_source'],
    },
    { items: ['pear', 'Grape', 'fig'], sortedItems: ['fig', 'Grape', 'pear'] },
  ]);
});

test('a sorted list, numbers by value, a pair, and plain words are left alone', () => {
  const lines = [
    'Use `--space-8`, `--space-16`, and `--space-24`.',
    'It ignores `-10`, `-2`, `0`, and `1.5`.',
    'Set `pear` and `grape`, or pick red, blue, and green.',
  ];
  expect(lines.flatMap((line) => unsortedLists(line))).toStrictEqual([]);
});

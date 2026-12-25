import { expect, test } from 'vitest';
import { countedThings } from '#source/checks/prose-counts';

test('a count of things is found, in words or in digits', () => {
  const phrases = {
    'All 3 children paint.': ['3 children'],
    'It runs at seven widths and on each of the four screens.': ['seven widths', 'four screens'],
    'It writes 5 small files.': ['5 small files'],
    'Open the menu, followed by three menus.': ['three menus'],
    'Read the two guides.': ['the two guides'],
    'Three ripe red grapes are left.': ['Three ripe red grapes'],
  };
  for (const [line, counted] of Object.entries(phrases)) {
    expect(countedThings(line)).toStrictEqual(counted);
  }
});

test('a measure, a limit, a pair in general, a date, and a version are left alone', () => {
  const lines = [
    'It runs three times and waits 10 minutes.',
    'A button needs 4 pixels and at most 3 borders.',
    'More than three cards never sit side by side.',
    'Two layers that share a number still get two tokens.',
    'The 48 drawings print on paper.',
    'Node 22 runs tests, and version 1.5 fixes bugs.',
    'One of three is ripe.',
    'The file has three and shows them.',
    'The bus stops at four.',
    'The head takes 4 bytes.',
    'Five plus two.',
    'It waits three continuous seconds.',
  ];
  expect(lines.flatMap((line) => countedThings(line))).toStrictEqual([]);
});

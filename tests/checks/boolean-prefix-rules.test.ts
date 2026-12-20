import { expect, test } from 'vitest';
import { booleanPrefixProblems } from '#source/checks/boolean-prefix-rules';
import { parsedSource } from '#source/checks/syntax-tree';

test('a boolean needs a can, has, is, or should prefix', () => {
  const source = parsedSource(
    'flags.ts',
    [
      'const isOpen = true;',
      'const open = false;',
      'let visible: boolean;',
      'let count: number;',
      "function toggle(shouldAnimate: boolean, animate = true, label = 'menu') {}",
      '',
    ].join('\n'),
  );
  expect(booleanPrefixProblems('flags.ts', source)).toEqual([
    'flags.ts names the boolean open without one of the prefixes can, has, is, or should',
    'flags.ts names the boolean visible without one of the prefixes can, has, is, or should',
    'flags.ts names the boolean animate without one of the prefixes can, has, is, or should',
  ]);
});

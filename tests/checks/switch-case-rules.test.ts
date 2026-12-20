import { expect, test } from 'vitest';
import { switchCaseBraceProblems } from '#source/checks/switch-case-rules';

const markup = [
  '---',
  "const kind = 'stone';",
  '---',
  '{(() => {',
  '  switch (kind) {',
  "    case 'badge': {",
  '      return <span />;',
  '    }',
  "    case 'stone': {",
  "      const label = 'stone';",
  '      return <span>{label}</span>;',
  '    }',
  "    case 'tower':",
  '      return <span />;',
  '  }',
  '})()}',
  '',
].join('\n');

test('a switch case in markup keeps braces only to declare a variable', () => {
  expect(switchCaseBraceProblems('src/components/Kind.astro', markup)).toEqual([
    'src/components/Kind.astro:6 wraps a switch case in braces, drop them unless the case declares a variable',
  ]);
});

test('scripts are left to oxlint', () => {
  expect(switchCaseBraceProblems('src/scripts/kind.ts', markup)).toEqual([]);
});

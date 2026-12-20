import { expect, test } from 'vitest';
import { controlFlowProblems } from '#source/checks/control-flow-rules';
import { parsedSource } from '#source/checks/syntax-tree';

test('equality on one value is a switch and exclusive tests use else if', () => {
  const source = parsedSource(
    'flow.ts',
    [
      'function pick(kind: string, other: string) {',
      '  if (!kind) {',
      '    return 0;',
      '  }',
      "  if (kind === 'stone') {",
      "    other = 'a';",
      "  } else if (kind === 'tower') {",
      "    other = 'b';",
      '  } else {',
      "    other = 'c';",
      '  }',
      "  if (kind === 'badge') {",
      "    other = 'd';",
      '  }',
      "  if ('grape' === kind) {",
      "    other = 'e';",
      '  }',
      '  if (!(kind && other)) {',
      "    other = 'f';",
      '  }',
      '  if (kind === other) {',
      "    other = 'g';",
      "  } else if (kind === 'stone') {",
      "    other = 'h';",
      '  }',
      '  return other;',
      '}',
      '',
    ].join('\n'),
  );
  expect(controlFlowProblems('flow.ts', source)).toEqual([
    'flow.ts compares kind with separate if statements, chain them with else if',
    'flow.ts compares kind with if instead of switch',
    'flow.ts negates a logical group instead of negating each condition',
  ]);
});

test('tests of the same value that return still chain with else if', () => {
  const source = parsedSource(
    'calendar.ts',
    [
      'function phase(day: number) {',
      '  if (day === 0 || day > LAST_DAY) {',
      "    return 'regular';",
      '  }',
      '  if (day === LAST_DAY) {',
      "    return 'last-day';",
      '  }',
      '  if (day >= LAST_DAYS_START) {',
      "    return 'last-days';",
      '  }',
      "  return 'order';",
      '}',
      '',
    ].join('\n'),
  );
  expect(controlFlowProblems('calendar.ts', source)).toEqual([
    'calendar.ts compares day with separate if statements, chain them with else if',
  ]);
});

test('a guard on another value and a chain with else if are allowed', () => {
  const source = parsedSource(
    'guards.ts',
    [
      'function phase(day: number | null, kind: string) {',
      '  if (day == null) {',
      '    return null;',
      '  }',
      '  if (kind.length === 0) {',
      "    return 'none';",
      '  }',
      '  if (day > LAST_DAY) {',
      "    return 'regular';",
      '  } else if (day === LAST_DAY) {',
      "    return 'last-day';",
      '  }',
      "  return 'order';",
      '}',
      '',
    ].join('\n'),
  );
  expect(controlFlowProblems('guards.ts', source)).toEqual([]);
});

test('tests of the same value that can both pass stay separate', () => {
  const source = parsedSource(
    'neighbors.ts',
    [
      'function neighbors(column: number, width: number): number[] {',
      '  const found: number[] = [];',
      '  if (column > 0) {',
      '    found.push(column - 1);',
      '  }',
      '  if (column < width - 1) {',
      '    found.push(column + 1);',
      '  }',
      '  return found;',
      '}',
      '',
    ].join('\n'),
  );
  expect(controlFlowProblems('neighbors.ts', source)).toEqual([]);
});

test('a test or a ternary on an enum member is a switch', () => {
  const source = parsedSource(
    'theme.ts',
    [
      'function pick(theme: Theme, size: number) {',
      '  if (theme === Theme.DARK) {',
      "    return 'night';",
      '  }',
      '  if (Theme.LIGHT !== theme) {',
      "    return 'day';",
      '  } else if (theme === Theme.DARK) {',
      "    return 'dusk';",
      '  }',
      '  if (size === Number.MAX_SAFE_INTEGER || size === Math.PI) {',
      "    return 'wide';",
      '  }',
      "  return theme === Theme.LIGHT ? 'light' : (theme.length > 0 ? 'other' : 'none');",
      '}',
      '',
    ].join('\n'),
  );
  expect(controlFlowProblems('theme.ts', source)).toEqual([
    'theme.ts branches on theme with if instead of switch',
    'theme.ts branches on theme with if instead of switch',
    'theme.ts chooses by theme with a ternary instead of switch',
  ]);
});

test('a chain of tests on one enum is a switch', () => {
  const source = parsedSource(
    'chain.ts',
    [
      'function pick(theme: Theme) {',
      '  if (theme === Theme.DARK) {',
      "    return 'night';",
      '  } else if (theme === Theme.LIGHT) {',
      "    return 'day';",
      '  }',
      "  return 'none';",
      '}',
      '',
    ].join('\n'),
  );
  expect(controlFlowProblems('chain.ts', source)).toEqual([
    'chain.ts compares theme with if instead of switch',
  ]);
});

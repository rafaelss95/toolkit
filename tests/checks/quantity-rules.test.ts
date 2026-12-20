import { expect, test } from 'vitest';
import { quantityNameProblems } from '#source/checks/quantity-rules';
import { parsedSource } from '#source/checks/syntax-tree';

test('a numeric constant names its concept and its unit', () => {
  const source = parsedSource(
    'quantities.ts',
    [
      'const three = 3;',
      'const value2 = 2;',
      'const numberOfSnowflakes = 9;',
      'const FADE_DURATION_IN_MILLISECONDS = 200;',
      'const fadeDelay = 100;',
      'const STONE_SIZE_IN_REM = 2;',
      'const stoneWidth = 4;',
      'const GLOW_DURATION_IN_PIXELS = 4;',
      'const snowflakeCount = -5;',
      'let changing = 4;',
      "const label = 'four';",
      '',
    ].join('\n'),
  );
  expect(quantityNameProblems('quantities.ts', source)).toEqual([
    'quantities.ts names the quantity three after its value',
    'quantities.ts names the quantity value2 after its value',
    'quantities.ts names the quantity numberOfSnowflakes after its value',
    'quantities.ts quantity fadeDelay does not name its time unit',
    'quantities.ts quantity stoneWidth does not name its unit',
    'quantities.ts quantity GLOW_DURATION_IN_PIXELS does not name its time unit',
  ]);
});

import { expect, test } from 'vitest';
import { runtimeVariables } from '#source/checks/runtime-variables';

test('the variables that a script sets are read from scripts and Astro files alone', () => {
  const text = "card.style.setProperty('--index', '1');\ncard.style.setProperty('color', ink);\n";
  expect([
    ...runtimeVariables([
      { filePath: 'src/scripts/card.ts', text },
      { filePath: 'src/components/Card.astro', text: text.replace('--index', '--turn') },
      { filePath: 'docs/card.md', text: text.replace('--index', '--size') },
    ]),
  ]).toStrictEqual(['--index', '--turn']);
});

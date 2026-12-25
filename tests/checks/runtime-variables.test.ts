import { expect, test } from 'vitest';
import { runtimeVariables } from '#source/checks/runtime-variables';

test('the variables that a script sets are read from scripts alone', () => {
  const text = "card.style.setProperty('--index', '1');\ncard.style.setProperty('color', ink);\n";
  expect([
    ...runtimeVariables([
      { filePath: 'src/scripts/card.ts', text },
      { filePath: 'docs/card.md', text: text.replace('--index', '--size') },
    ]),
  ]).toEqual(['--index']);
});

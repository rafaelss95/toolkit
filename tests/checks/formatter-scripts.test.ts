import { expect, test } from 'vitest';
import { isFormatterChecked } from '#source/checks/formatter-scripts';

const script = 'format-astro.ts';

test('the project check, the format check, and an own script count as a formatter check', () => {
  for (const command of [
    'toolkit check',
    'node bin/toolkit.js check',
    'toolkit format --check',
    `tsx scripts/${script} --check`,
  ]) {
    expect(isFormatterChecked(`{ "scripts": { "check": "${command}" } }`, script)).toBe(true);
  }
});

test('a command that only writes or runs another check does not count', () => {
  for (const command of ['toolkit format', 'toolkit lint', `tsx scripts/${script}`]) {
    expect(isFormatterChecked(`{ "scripts": { "check": "${command}" } }`, script)).toBe(false);
  }
});

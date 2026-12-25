import { expect, test } from 'vitest';
import { componentLengthProblems } from '#source/checks/component-length-rules';

const LIMIT_LINE_COUNT = 400;
const ROOT = '/repository';
const FITTING_COMPONENT = '<p />\n'.repeat(LIMIT_LINE_COUNT);
const LONG_COMPONENT = '<p />\n'.repeat(LIMIT_LINE_COUNT + 1);

test('an Astro component has at most 400 lines', () => {
  const sourceTexts = [
    { filePath: `${ROOT}/src/components/Long.astro`, text: LONG_COMPONENT },
    { filePath: `${ROOT}/src/components/Short.astro`, text: FITTING_COMPONENT },
    { filePath: `${ROOT}/source/long.ts`, text: LONG_COMPONENT },
  ];
  expect(componentLengthProblems(ROOT, sourceTexts)).toStrictEqual([
    'src/components/Long.astro has 401 lines, more than 400',
  ]);
});

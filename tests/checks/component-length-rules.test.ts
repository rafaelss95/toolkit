import { expect, test } from 'vitest';
import { componentLengthProblems } from '#source/checks/component-length-rules';

const LIMIT_LINE_COUNT = 400;
const ROOT = '/repository';
const fittingComponent = '<p />\n'.repeat(LIMIT_LINE_COUNT);
const longComponent = '<p />\n'.repeat(LIMIT_LINE_COUNT + 1);

test('an Astro component has at most 400 lines', () => {
  const sourceTexts = [
    { filePath: `${ROOT}/src/components/Long.astro`, text: longComponent },
    { filePath: `${ROOT}/src/components/Short.astro`, text: fittingComponent },
    { filePath: `${ROOT}/source/long.ts`, text: longComponent },
  ];
  expect(componentLengthProblems(ROOT, sourceTexts)).toEqual([
    'src/components/Long.astro has 401 lines, more than 400',
  ]);
});

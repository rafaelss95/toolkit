import { expect, test } from 'vitest';
import { componentLengthProblems } from '#source/checks/component-length-rules';

const limitLineCount = 400;
const root = '/repository';
const fittingComponent = '<p />\n'.repeat(limitLineCount);
const longComponent = '<p />\n'.repeat(limitLineCount + 1);

test('an Astro component has at most 400 lines', () => {
  const sourceTexts = [
    { filePath: `${root}/src/components/Long.astro`, text: longComponent },
    { filePath: `${root}/src/components/Short.astro`, text: fittingComponent },
    { filePath: `${root}/source/long.ts`, text: longComponent },
  ];
  expect(componentLengthProblems(root, sourceTexts)).toEqual([
    'src/components/Long.astro has 401 lines, more than 400',
  ]);
});

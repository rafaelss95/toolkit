import { expect, test } from 'vitest';
import {
  isPerformanceLow,
  LighthouseCategory,
  lighthouseProblems,
  lighthouseSummary,
  medianPerformance,
} from '#source/checks/lighthouse-rules';

const perfectScores = {
  [LighthouseCategory.ACCESSIBILITY]: 1,
  [LighthouseCategory.BEST_PRACTICES]: 1,
  [LighthouseCategory.PERFORMANCE]: 0.97,
  [LighthouseCategory.SEO]: 1,
} as const satisfies Record<LighthouseCategory, number>;
const slowScores = {
  ...perfectScores,
  [LighthouseCategory.PERFORMANCE]: 0.82,
} as const satisfies Record<LighthouseCategory, number>;

test('accessibility, best practices, and SEO need 100 and performance needs 90', () => {
  expect(lighthouseProblems('phone', perfectScores)).toStrictEqual([]);
  expect(
    lighthouseProblems('phone', {
      ...perfectScores,
      [LighthouseCategory.PERFORMANCE]: 0.89,
      [LighthouseCategory.SEO]: 0.92,
    }),
  ).toStrictEqual([
    'phone performance scored 89 and needs 90',
    'phone seo scored 92 and needs 100',
  ]);
});

test('a category without a score fails', () => {
  expect(
    lighthouseProblems('desktop', { ...perfectScores, [LighthouseCategory.ACCESSIBILITY]: null }),
  ).toStrictEqual(['desktop accessibility scored nothing and needs 100']);
});

test('the summary lists every category', () => {
  expect(lighthouseSummary('desktop', perfectScores)).toBe(
    'desktop: accessibility 100, best-practices 100, performance 97, seo 100',
  );
});

test('only a performance below the minimum is low', () => {
  expect(isPerformanceLow({ [LighthouseCategory.PERFORMANCE]: 0.89 })).toBe(true);
  expect(isPerformanceLow({ [LighthouseCategory.PERFORMANCE]: 0.9 })).toBe(false);
  expect(isPerformanceLow({ [LighthouseCategory.PERFORMANCE]: null })).toBe(false);
  expect(isPerformanceLow({ ...perfectScores, [LighthouseCategory.SEO]: 0 })).toBe(false);
});

test('one slow run does not decide the performance, and two do', () => {
  const { [LighthouseCategory.PERFORMANCE]: perfectPerformance } = perfectScores;
  const { [LighthouseCategory.PERFORMANCE]: slowPerformance } = slowScores;
  expect(medianPerformance([slowScores, perfectScores, perfectScores])).toBe(perfectPerformance);
  expect(medianPerformance([slowScores, perfectScores, slowScores])).toBe(slowPerformance);
});

test('a run without a performance counts as the slowest', () => {
  const missingScores = {
    ...perfectScores,
    [LighthouseCategory.PERFORMANCE]: null,
  } as const satisfies Record<LighthouseCategory, number | null>;
  expect(medianPerformance([missingScores, perfectScores, missingScores])).toBe(0);
});

import { expect, test } from 'vitest';
import {
  LighthouseCategory,
  lighthouseProblems,
  lighthouseSummary,
} from '#source/checks/lighthouse-rules';

const perfectScores = {
  [LighthouseCategory.ACCESSIBILITY]: 1,
  [LighthouseCategory.BEST_PRACTICES]: 1,
  [LighthouseCategory.PERFORMANCE]: 0.97,
  [LighthouseCategory.SEO]: 1,
} as const satisfies Record<LighthouseCategory, number>;

test('accessibility, best practices, and SEO need 100 and performance needs 90', () => {
  expect(lighthouseProblems('phone', perfectScores)).toEqual([]);
  expect(
    lighthouseProblems('phone', {
      ...perfectScores,
      [LighthouseCategory.PERFORMANCE]: 0.89,
      [LighthouseCategory.SEO]: 0.92,
    }),
  ).toEqual(['phone performance scored 89 and needs 90', 'phone seo scored 92 and needs 100']);
});

test('a category without a score fails', () => {
  expect(
    lighthouseProblems('desktop', { ...perfectScores, [LighthouseCategory.ACCESSIBILITY]: null }),
  ).toEqual(['desktop accessibility scored nothing and needs 100']);
});

test('the summary lists every category', () => {
  expect(lighthouseSummary('desktop', perfectScores)).toBe(
    'desktop: accessibility 100, best-practices 100, performance 97, seo 100',
  );
});

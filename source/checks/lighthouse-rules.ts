const HALF_DIVISOR = 2;
const PERCENT_PER_SCORE = 100;

export enum LighthouseCategory {
  ACCESSIBILITY = 'accessibility',
  BEST_PRACTICES = 'best-practices',
  PERFORMANCE = 'performance',
  SEO = 'seo',
}

const minimumScores: Readonly<Record<LighthouseCategory, number>> = {
  [LighthouseCategory.ACCESSIBILITY]: 1,
  [LighthouseCategory.BEST_PRACTICES]: 1,
  [LighthouseCategory.PERFORMANCE]: 0.9,
  [LighthouseCategory.SEO]: 1,
};

export function isPerformanceLow({ performance }: LighthouseScores): boolean {
  return performance != null && performance < minimumScores[LighthouseCategory.PERFORMANCE];
}

export function lighthouseProblems(
  presetName: string,
  scores: LighthouseScores,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const category of Object.values(LighthouseCategory)) {
    const score = scores[category] ?? null;
    const minimumScore = minimumScores[category];
    if (score != null && score >= minimumScore) {
      continue;
    }
    problems.push(
      `${presetName} ${category} scored ${percentText(score)} and needs ${percentText(minimumScore)}`,
    );
  }
  return problems;
}

export function lighthouseSummary(presetName: string, scores: LighthouseScores): string {
  const parts = Object.values(LighthouseCategory).map(
    (category) => `${category} ${percentText(scores[category] ?? null)}`,
  );
  return `${presetName}: ${parts.join(', ')}`;
}

export function medianPerformance(runs: ReadonlyArray<LighthouseScores>): number | null {
  const sorted = runs
    .map(({ performance }) => performance ?? 0)
    .toSorted((one, other) => one - other);
  return sorted[Math.floor(sorted.length / HALF_DIVISOR)] ?? null;
}

function percentText(score: number | null): string {
  return score == null ? 'nothing' : String(Math.round(score * PERCENT_PER_SCORE));
}

export type LighthouseScores = Readonly<Partial<Record<LighthouseCategory, number | null>>>;

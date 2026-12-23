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

export function lighthouseProblems(
  presetName: string,
  scores: Readonly<Partial<Record<LighthouseCategory, number | null>>>,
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

export function lighthouseSummary(
  presetName: string,
  scores: Readonly<Partial<Record<LighthouseCategory, number | null>>>,
): string {
  const parts = Object.values(LighthouseCategory).map(
    (category) => `${category} ${percentText(scores[category] ?? null)}`,
  );
  return `${presetName}: ${parts.join(', ')}`;
}

function percentText(score: number | null): string {
  return score == null ? 'nothing' : String(Math.round(score * PERCENT_PER_SCORE));
}

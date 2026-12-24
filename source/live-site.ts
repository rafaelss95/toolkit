import type { LivePageSettings } from '#source/configuration';

export enum LiveProblemKind {
  DEPLOY = 'deploy',
  PROJECT = 'project',
  SITE = 'site',
}

export const slowDeployProblem: LiveProblem = {
  kind: LiveProblemKind.DEPLOY,
  text: 'The deploy of the last merge did not end in 10 minutes',
};
const SUCCESS_STATUS_NUMBER = 200;

export function hasSiteProblem(problems: ReadonlyArray<LiveProblem>): boolean {
  return problems.some(({ kind }) => kind === LiveProblemKind.SITE);
}

export function pageProblems(
  { path, texts }: LivePageSettings,
  answer: LiveAnswer,
): ReadonlyArray<LiveProblem> {
  const kind = LiveProblemKind.SITE;
  if (answer.status !== SUCCESS_STATUS_NUMBER) {
    return [{ kind, text: `${path} answers ${String(answer.status)}` }];
  }
  const problems: LiveProblem[] = [];
  for (const text of texts) {
    if (answer.text.includes(text)) {
      continue;
    }
    problems.push({ kind, text: `${path} does not contain ${text}` });
  }
  return problems;
}

export function problemList(problems: ReadonlyArray<LiveProblem>): string {
  return problems.map(({ text }) => `- ${text}`).join('\n');
}

export type LiveAnswer = { status: number; text: string };

export type LiveProblem = { kind: LiveProblemKind; text: string };

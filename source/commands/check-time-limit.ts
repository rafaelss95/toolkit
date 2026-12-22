import { reportProblems } from '#source/checks/report';
import { gitHubAnswer } from '#source/github';
import { textAt } from '#source/json-values';
import {
  slowestJobLines,
  timedJobs,
  timeReport,
  TimeVerdict,
  workingSeconds,
} from '#source/time-limit';

const ANNOTATION_LINE_BREAK = '%0A';
const { GITHUB_REPOSITORY, GITHUB_RUN_ID, GITHUB_TOKEN, RUNNER_NAME = '' } = process.env;

enum AnnotationLevel {
  ERROR = 'error',
  WARNING = 'warning',
}

function annotate(level: AnnotationLevel, lines: ReadonlyArray<string>): void {
  process.stdout.write(`::${level} title=CI time::${lines.join(ANNOTATION_LINE_BREAK)}\n`);
}

async function checkTimeLimit(path: string, token: string): Promise<number> {
  const run = await gitHubAnswer({ path, token });
  const jobList = await gitHubAnswer({ path: `${path}/jobs?per_page=100`, token });
  const failedAnswer = [run, jobList].find(({ isSuccessful }) => !isSuccessful);
  if (failedAnswer != null) {
    annotate(AnnotationLevel.WARNING, [
      `GitHub answered ${String(failedAnswer.statusNumber)} for the times of this run. A private project gives the job that calls the toolkit the "actions: read" permission`,
    ]);
    return 0;
  }
  const jobs = timedJobs(jobList.value, { ownRunnerName: RUNNER_NAME, readAt: Date.now() });
  const attemptStartedAt = Date.parse(textAt(run.value, ['run_started_at']) ?? '');
  const { summary, verdict } = timeReport(workingSeconds(jobs, attemptStartedAt));
  const lines = [[summary], slowestJobLines(jobs)].flat();
  switch (verdict) {
    case TimeVerdict.NEAR_LIMIT:
      annotate(AnnotationLevel.WARNING, lines);
      return 0;
    case TimeVerdict.OVER_LIMIT:
      annotate(AnnotationLevel.ERROR, lines);
      return 1;
    case TimeVerdict.WITHIN_LIMIT:
      process.stdout.write(`${lines.join('\n')}\n`);
      return 0;
  }
}

process.exitCode =
  GITHUB_REPOSITORY == null || GITHUB_RUN_ID == null || GITHUB_TOKEN == null
    ? reportProblems([
        'toolkit time-limit needs GITHUB_REPOSITORY, GITHUB_RUN_ID, and GITHUB_TOKEN',
      ])
    : await checkTimeLimit(
        `repos/${GITHUB_REPOSITORY}/actions/runs/${GITHUB_RUN_ID}`,
        GITHUB_TOKEN,
      );

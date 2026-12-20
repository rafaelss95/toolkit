import { reportProblems } from '#source/checks/report';
import { gitHubAnswer } from '#source/github';
import { listAt, textAt } from '#source/json-values';
import { attributionLines, withoutAttribution } from '#source/tool-attribution';

const SHORT_SHA_LENGTH = 7;
const { GITHUB_REPOSITORY, GITHUB_TOKEN, PULL_REQUEST_NUMBER } = process.env;

async function cleanPullRequest(path: string, token: string): Promise<ReadonlyArray<string>> {
  const pullRequest = await gitHubAnswer({ path, token });
  const body = textAt(pullRequest.value, ['body']) ?? '';
  if (attributionLines(body).length > 0) {
    const { isSuccessful, statusNumber } = await gitHubAnswer({
      fields: { body: withoutAttribution(body) },
      method: 'PATCH',
      path,
      token,
    });
    if (!isSuccessful) {
      return [
        `the description keeps the tool attribution, GitHub answered ${String(statusNumber)}`,
      ];
    }
    process.stdout.write('removed the tool attribution from the description\n');
  }
  const commits = await gitHubAnswer({ path: `${path}/commits?per_page=100`, token });
  return listAt({ commits: commits.value }, ['commits']).flatMap((entry) => commitProblems(entry));
}

function commitProblems(entry: unknown): ReadonlyArray<string> {
  const shortSha = (textAt(entry, ['sha']) ?? '').slice(0, SHORT_SHA_LENGTH);
  return attributionLines(textAt(entry, ['commit', 'message']) ?? '').map(
    (line) => `commit ${shortSha} carries "${line}", amend it before merging`,
  );
}

process.exitCode =
  GITHUB_REPOSITORY == null || GITHUB_TOKEN == null || PULL_REQUEST_NUMBER == null
    ? reportProblems([
        'toolkit pull-request needs GITHUB_REPOSITORY, GITHUB_TOKEN, and PULL_REQUEST_NUMBER',
      ])
    : reportProblems(
        await cleanPullRequest(
          `repos/${GITHUB_REPOSITORY}/pulls/${PULL_REQUEST_NUMBER}`,
          GITHUB_TOKEN,
        ),
      );

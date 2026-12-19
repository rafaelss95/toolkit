import { reportProblems } from '#source/checks/report';
import { isRecord } from '#source/json-values';
import { attributionLines, withoutAttribution } from '#source/tool-attribution';

const API_ADDRESS = 'https://api.github.com';
const SHORT_SHA_LENGTH = 7;
const { GITHUB_REPOSITORY, GITHUB_TOKEN, PULL_REQUEST_NUMBER } = process.env;

async function cleanPullRequest(
  repository: string,
  token: string,
  pullRequestNumber: string,
): Promise<ReadonlyArray<string>> {
  const pullRequestAddress = `${API_ADDRESS}/repos/${repository}/pulls/${pullRequestNumber}`;
  const headers = { accept: 'application/vnd.github+json', authorization: `Bearer ${token}` };
  const pullRequestResponse = await fetch(pullRequestAddress, { headers });
  const pullRequest: unknown = await pullRequestResponse.json();
  const body = isRecord(pullRequest) ? textField(pullRequest, 'body') : '';
  if (attributionLines(body).length > 0) {
    await fetch(pullRequestAddress, {
      body: JSON.stringify({ body: withoutAttribution(body) }),
      headers,
      method: 'PATCH',
    });
    process.stdout.write('removed the tool attribution from the description\n');
  }
  const commitsResponse = await fetch(`${pullRequestAddress}/commits?per_page=100`, { headers });
  const commits: unknown = await commitsResponse.json();
  return Array.isArray(commits) ? commitProblems(commits) : [];
}

function commitProblems(commits: ReadonlyArray<unknown>): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const entry of commits) {
    if (!isRecord(entry) || !isRecord(entry.commit)) {
      continue;
    }
    const shortSha = textField(entry, 'sha').slice(0, SHORT_SHA_LENGTH);
    for (const line of attributionLines(textField(entry.commit, 'message'))) {
      problems.push(`commit ${shortSha} carries "${line}", amend it before merging`);
    }
  }
  return problems;
}

function textField(record: Readonly<Record<string, unknown>>, name: string): string {
  const value = record[name];
  return typeof value === 'string' ? value : '';
}

process.exitCode =
  GITHUB_REPOSITORY == null || GITHUB_TOKEN == null || PULL_REQUEST_NUMBER == null
    ? reportProblems([
        'toolkit pull-request needs GITHUB_REPOSITORY, GITHUB_TOKEN, and PULL_REQUEST_NUMBER',
      ])
    : reportProblems(await cleanPullRequest(GITHUB_REPOSITORY, GITHUB_TOKEN, PULL_REQUEST_NUMBER));

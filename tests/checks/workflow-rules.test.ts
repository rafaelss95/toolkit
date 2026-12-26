import { expect, test } from 'vitest';
import { workflowProblems } from '#source/checks/workflow-rules';

const PULL_REQUEST_TRIGGER = `on:
  pull_request:
    types:
      - opened
      - synchronize
      - reopened
      - ready_for_review
concurrency:
  cancel-in-progress: true
jobs:
`;

function pullRequestWorkflow(jobs: ReadonlyArray<string>): string {
  return `${PULL_REQUEST_TRIGGER}${jobs.join('\n')}\n`;
}

test('a pull request workflow skips drafts and cancels older runs', () => {
  const valid = pullRequestWorkflow([
    '  check:',
    '    if: github.event.pull_request.draft == false',
  ]);
  expect(workflowProblems('ci.yml', valid)).toStrictEqual([]);
  const labeled = pullRequestWorkflow([
    '  check:',
    "    if: github.event.pull_request.draft == false || contains(github.event.pull_request.labels.*.name, 'test-draft')",
  ]);
  expect(workflowProblems('ci.yml', labeled)).toStrictEqual([]);
  const invalid = [
    'on:',
    '  pull_request:',
    '    types:',
    '      - opened',
    'jobs:',
    '  check:',
    '    runs-on: ubuntu-latest',
    '',
  ].join('\n');
  expect(workflowProblems('ci.yml', invalid)).toStrictEqual([
    'ci.yml pull_request trigger is missing ready_for_review',
    'ci.yml pull_request trigger is missing reopened',
    'ci.yml pull_request trigger is missing synchronize',
    'ci.yml does not cancel the older run',
    'ci.yml job check runs on a draft pull request',
  ]);
  expect(workflowProblems('ci.yml', 'on:\n  push:\n')).toStrictEqual([]);
  expect(workflowProblems('notes.md', invalid)).toStrictEqual([]);
});

test('the npm steps between two setup steps run in alphabetical order', () => {
  const workflow = pullRequestWorkflow([
    '  check:',
    '    if: github.event.pull_request.draft == false',
    '    steps:',
    '      - run: npm ci',
    '      - run: npm run lint',
    '      - run: npm run check:source',
    '      - run: npm test',
    '      - run: npm run build',
    '      - run: npm run check:lighthouse',
    '      - run: npm run test:browser',
  ]);
  expect(workflowProblems('ci.yml', workflow)).toStrictEqual([
    'ci.yml job check runs npm run lint, npm run check:source, npm test out of alphabetical order',
  ]);
  expect(
    workflowProblems(
      'ci.yml',
      workflow.replace(
        'npm run lint\n      - run: npm run check:source',
        'npm run check:source\n      - run: npm run lint',
      ),
    ),
  ).toStrictEqual([]);
});

test('the job that sums up the checks waits for every other job', () => {
  const workflow = pullRequestWorkflow([
    '  all-checks:',
    '    if: always() && github.event.pull_request.draft == false',
    '    needs:',
    '      - check',
    '  browser:',
    '    if: github.event.pull_request.draft == false',
    '  check:',
    '    if: github.event.pull_request.draft == false',
  ]);
  expect(workflowProblems('ci.yml', workflow)).toStrictEqual([
    'ci.yml job all-checks does not wait for browser',
  ]);
});

test('a workflow calls a command or a script instead of carrying code', () => {
  const steps = [
    'on:',
    '  push:',
    'jobs:',
    '  check:',
    '    steps:',
    '      - run: npm ci',
    `      - run: npx playwright install \${{ matrix.isPhone && 'webkit' || 'chromium' }}`,
    '      - run: |',
    '          echo hello',
    '      - name: Push',
    '        run: git add . && git push',
    '      - run: echo "$(date)"',
    '',
  ].join('\n');
  expect(workflowProblems('watch.yml', steps)).toStrictEqual([
    'watch.yml:8 has code in the workflow, move it to a script file',
    'watch.yml:11 has code in the workflow, move it to a script file',
    'watch.yml:12 has code in the workflow, move it to a script file',
  ]);
});

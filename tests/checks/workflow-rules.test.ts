import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { workflowProblems } from '#source/checks/workflow-rules';
import { repositoryRoot } from '#tests/repository-root';

test('a pull request workflow skips drafts and cancels older runs', () => {
  const valid = [
    'on:',
    '  pull_request:',
    '    types:',
    '      - opened',
    '      - synchronize',
    '      - reopened',
    '      - ready_for_review',
    'concurrency:',
    '  cancel-in-progress: true',
    'jobs:',
    '  check:',
    '    if: github.event.pull_request.draft == false',
    '',
  ].join('\n');
  expect(workflowProblems('ci.yml', valid)).toEqual([]);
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
  expect(workflowProblems('ci.yml', invalid)).toEqual([
    'ci.yml pull_request trigger is missing ready_for_review',
    'ci.yml pull_request trigger is missing reopened',
    'ci.yml pull_request trigger is missing synchronize',
    'ci.yml does not cancel the older run',
    'ci.yml job check runs on a draft pull request',
  ]);
  expect(workflowProblems('ci.yml', 'on:\n  push:\n')).toEqual([]);
  expect(workflowProblems('notes.md', invalid)).toEqual([]);
});

test('the npm steps between two setup steps run in alphabetical order', () => {
  const steps = [
    'on:',
    '  pull_request:',
    '    types:',
    '      - opened',
    '      - synchronize',
    '      - reopened',
    '      - ready_for_review',
    'concurrency:',
    '  cancel-in-progress: true',
    'jobs:',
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
    '',
  ].join('\n');
  expect(workflowProblems('ci.yml', steps)).toEqual([
    'ci.yml job check runs npm run lint, npm run check:source, npm test out of alphabetical order',
  ]);
  expect(
    workflowProblems(
      'ci.yml',
      steps.replace(
        'npm run lint\n      - run: npm run check:source',
        'npm run check:source\n      - run: npm run lint',
      ),
    ),
  ).toEqual([]);
});

test('the job that sums up the checks waits for every other job', () => {
  const steps = [
    'on:',
    '  pull_request:',
    '    types:',
    '      - opened',
    '      - synchronize',
    '      - reopened',
    '      - ready_for_review',
    'concurrency:',
    '  cancel-in-progress: true',
    'jobs:',
    '  all-checks:',
    '    if: always() && github.event.pull_request.draft == false',
    '    needs:',
    '      - check',
    '  browser:',
    '    if: github.event.pull_request.draft == false',
    '  check:',
    '    if: github.event.pull_request.draft == false',
    '',
  ].join('\n');
  expect(workflowProblems('ci.yml', steps)).toEqual([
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
    [
      '      - run: npx playwright install $',
      "{{ matrix.isPhone && 'webkit' || 'chromium' }}",
    ].join(''),
    '      - run: |',
    '          echo hello',
    '      - name: Push',
    '        run: git add . && git push',
    '      - run: echo "$(date)"',
    '',
  ].join('\n');
  expect(workflowProblems('watch.yml', steps)).toEqual([
    'watch.yml:8 has code in the workflow, move it to a script file',
    'watch.yml:11 has code in the workflow, move it to a script file',
    'watch.yml:12 has code in the workflow, move it to a script file',
  ]);
});

test('every workflow that a project copies from the package follows the rules', () => {
  const templates = [
    'ci.yml',
    'live-site.yml',
    'merge-pull-requests.yml',
    'update-branch.yml',
    'update-pull-requests.yml',
  ];
  const folder = join(repositoryRoot(), 'templates');
  const problems = templates.flatMap((name) => {
    const text = readFileSync(join(folder, name), 'utf8');
    return workflowProblems(`.github/workflows/${name}`, text);
  });
  expect(problems).toEqual([]);
});

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { pullRequestTemplateProblems } from '#source/checks/pull-request-template-rules';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const TEMPLATE_PATH = '.github/pull_request_template.md';
const interfacePaths = ['src/components/Card.astro'] as const;

test('a project with an interface asks for pictures before and after', () => {
  const expected = [
    '.github/pull_request_template.md must ask for pictures before and after, copy it from templates of @rafaelss95/toolkit',
  ];
  expect(pullRequestTemplateProblems(writeTree({}), interfacePaths)).toStrictEqual(expected);
  const root = writeTree({ [TEMPLATE_PATH]: '## Summary\n' });
  expect(pullRequestTemplateProblems(root, interfacePaths)).toStrictEqual(expected);
});

test('the template of the package passes, and a project without an interface needs none', () => {
  const template = readFileSync(
    join(repositoryRoot(), 'templates/pull_request_template.md'),
    'utf8',
  );
  const root = writeTree({ [TEMPLATE_PATH]: template });
  expect(pullRequestTemplateProblems(root, interfacePaths)).toStrictEqual([]);
  expect(pullRequestTemplateProblems(writeTree({}), ['source/menu.ts'])).toStrictEqual([]);
});

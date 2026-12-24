import { join } from 'node:path';
import { numberAt, textAt } from '#source/json-values';
import { commandLines } from '#source/shell';

const PLAYWRIGHT_PATH = 'node_modules/.bin/playwright';
const REPORTER_PATH = join(import.meta.dirname, 'project-reporter.ts');

export function testProjects(
  root: string,
  testArguments: ReadonlyArray<string>,
): ReadonlyArray<TestProject> {
  const listArguments = ['test', '--list', '--pass-with-no-tests', `--reporter=${REPORTER_PATH}`];
  const lines = commandLines({
    parameters: [listArguments, testArguments].flat(),
    program: join(root, PLAYWRIGHT_PATH),
    root,
  });
  const projects: unknown = JSON.parse(lines.at(-1) ?? '[]');
  return Array.isArray(projects)
    ? projects.map((project: unknown) => ({
        browserName: textAt(project, ['browserName']) ?? '',
        name: textAt(project, ['name']) ?? '',
        testCount: numberAt(project, ['testCount']) ?? 0,
      }))
    : [];
}

export type TestProject = { browserName: string; name: string; testCount: number };

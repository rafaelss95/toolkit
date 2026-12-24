import { join } from 'node:path';
import { commandLines } from '#source/shell';

const PLAYWRIGHT_PATH = 'node_modules/.bin/playwright';
const REPORTER_PATH = join(import.meta.dirname, 'browser-reporter.ts');

export function browsersOfTests(
  root: string,
  testArguments: ReadonlyArray<string>,
): ReadonlyArray<string> {
  const listArguments = ['test', '--list', '--pass-with-no-tests', `--reporter=${REPORTER_PATH}`];
  const lines = commandLines({
    parameters: [listArguments, testArguments].flat(),
    program: join(root, PLAYWRIGHT_PATH),
    root,
  });
  const names: unknown = JSON.parse(lines.at(-1) ?? '[]');
  return Array.isArray(names) ? names.map(String) : [];
}

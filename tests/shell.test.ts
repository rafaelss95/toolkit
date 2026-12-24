import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, vi } from 'vitest';
import {
  commandLines,
  commandResult,
  isCommandSuccessful,
  runCommand,
  setStepOutput,
} from '#source/shell';
import { writeTree } from '#tests/temporary-files';

test('a command runs in its folder and returns its lines', () => {
  const root = writeTree({ 'a.txt': '', 'b.txt': '' });
  expect(commandLines({ parameters: [], program: 'ls', root })).toEqual(['a.txt', 'b.txt']);
  expect(isCommandSuccessful({ parameters: ['a.txt'], program: 'ls', root })).toBe(true);
  expect(isCommandSuccessful({ parameters: ['c.txt'], program: 'ls', root })).toBe(false);
  runCommand({ parameters: ['b.txt'], program: 'rm', root });
  expect(commandLines({ parameters: [], program: 'ls', root })).toEqual(['a.txt']);
});

test('the result of a command brings all it printed and how it ended', async () => {
  const root = writeTree({ 'a.txt': '' });
  const results = await Promise.all(
    ['echo grapes; echo plums >&2; exit 3', 'ls'].map((script) =>
      commandResult({ parameters: ['-c', script], program: 'sh', root }),
    ),
  );
  expect(results).toEqual([
    { exitCode: 3, output: 'grapes\nplums\n' },
    { exitCode: 0, output: 'a.txt\n' },
  ]);
});

test('a step output goes to the file GitHub reads, and nowhere without one', () => {
  const root = writeTree({ 'output.txt': '' });
  const outputPath = join(root, 'output.txt');
  vi.stubEnv('GITHUB_OUTPUT', outputPath);
  setStepOutput('is-ready', 'true');
  expect(readFileSync(outputPath, 'utf8')).toBe('is-ready=true\n');
  vi.stubEnv('GITHUB_OUTPUT', '');
  setStepOutput('is-ready', 'false');
  expect(readFileSync(outputPath, 'utf8')).toBe('is-ready=true\n');
});

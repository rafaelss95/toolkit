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
  expect(commandLines(root, 'ls', [])).toStrictEqual(['a.txt', 'b.txt']);
  expect(isCommandSuccessful(root, 'ls', ['a.txt'])).toBe(true);
  expect(isCommandSuccessful(root, 'ls', ['c.txt'])).toBe(false);
  runCommand(root, 'rm', ['b.txt']);
  expect(commandLines(root, 'ls', [])).toStrictEqual(['a.txt']);
});

test('the result of a command brings all it printed and how it ended', async () => {
  const root = writeTree({ 'a.txt': '' });
  const results = await Promise.all(
    ['echo grapes >&2; exit 3', 'ls'].map((script) => commandResult(root, 'sh', ['-c', script])),
  );
  expect(results).toStrictEqual([
    { exitCode: 3, output: 'grapes\n' },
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

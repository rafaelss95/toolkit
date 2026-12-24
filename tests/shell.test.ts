import { expect, test } from 'vitest';
import { commandLines, commandResult, isCommandSuccessful, runCommand } from '#source/shell';
import { writeTree } from '#tests/temporary-files';

test('a command runs in its folder and returns its lines', () => {
  const root = writeTree({ 'a.txt': '', 'b.txt': '' });
  expect(commandLines(root, 'ls', [])).toEqual(['a.txt', 'b.txt']);
  expect(isCommandSuccessful(root, 'ls', ['a.txt'])).toBe(true);
  expect(isCommandSuccessful(root, 'ls', ['c.txt'])).toBe(false);
  runCommand(root, 'rm', ['b.txt']);
  expect(commandLines(root, 'ls', [])).toEqual(['a.txt']);
});

test('the result of a command brings all it printed and how it ended', async () => {
  const root = writeTree({ 'a.txt': '' });
  const results = await Promise.all(
    ['echo grapes >&2; exit 3', 'ls'].map((script) => commandResult(root, 'sh', ['-c', script])),
  );
  expect(results).toEqual([
    { exitCode: 3, output: 'grapes\n' },
    { exitCode: 0, output: 'a.txt\n' },
  ]);
});

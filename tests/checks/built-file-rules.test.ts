import { expect, test } from 'vitest';
import { lockedBuiltFileProblems } from '#source/checks/built-file-rules';

test('a file that reaches the build still encrypted fails', () => {
  const files = [
    { path: 'index.html', read: (): Buffer => Buffer.from('<p>Grapes</p>') },
    { path: 'letters/one.webp', read: (): Buffer => Buffer.from('\0GITCRYPT\0grapes') },
  ];
  expect(lockedBuiltFileProblems(files)).toStrictEqual([
    'letters/one.webp is still encrypted in the build, run toolkit open before the build',
  ]);
});

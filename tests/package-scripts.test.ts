import { expect, test } from 'vitest';
import {
  installPackages,
  runPackageScript,
  scriptProblems,
  writeLockFile,
} from '#source/package-scripts';
import { callsOf, useFakePrograms } from '#tests/fake-programs';
import { writeTree } from '#tests/temporary-files';

test('a project runs its scripts with the package manager of its lock file', () => {
  const npmRoot = writeTree({ 'package-lock.json': '{}' });
  useFakePrograms(npmRoot, { npm: [] });
  installPackages(npmRoot);
  runPackageScript(npmRoot, 'build');
  expect(callsOf(npmRoot)).toBe('npm ci\nnpm run build\n');
  const pnpmRoot = writeTree({ 'pnpm-lock.yaml': '' });
  useFakePrograms(pnpmRoot, { pnpm: [] });
  installPackages(pnpmRoot);
  runPackageScript(pnpmRoot, 'build');
  expect(callsOf(pnpmRoot)).toBe('pnpm install --frozen-lockfile\npnpm run build\n');
});

test('the lock file is written without the scripts and the advice of the packages', () => {
  const npmRoot = writeTree({ 'package-lock.json': '{}' });
  useFakePrograms(npmRoot, { npm: [] });
  writeLockFile(npmRoot);
  expect(callsOf(npmRoot)).toBe(
    'npm install --ignore-scripts --no-audit --no-fund --package-lock-only\n',
  );
  const pnpmRoot = writeTree({ 'pnpm-lock.yaml': '' });
  useFakePrograms(pnpmRoot, { pnpm: [] });
  writeLockFile(pnpmRoot);
  expect(callsOf(pnpmRoot)).toBe(
    'pnpm install --ignore-scripts --lockfile-only --no-frozen-lockfile\n',
  );
});

test('a script that fails says why, line by line', () => {
  const root = writeTree({});
  useFakePrograms(root, {
    npm: ['echo "The price is wrong"', 'echo', 'echo "So is the name"', 'exit 1'],
  });
  expect(scriptProblems(root, 'check:price')).toStrictEqual([
    'The price is wrong',
    'So is the name',
  ]);
  useFakePrograms(root, { npm: ['exit 1'] });
  expect(scriptProblems(root, 'check:price')).toStrictEqual(['check:price failed']);
  useFakePrograms(root, { npm: ['echo "All right"'] });
  expect(scriptProblems(root, 'check:price')).toStrictEqual([]);
});

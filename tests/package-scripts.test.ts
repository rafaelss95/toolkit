import { expect, test } from 'vitest';
import { installPackages, runPackageScript, scriptProblems } from '#source/package-scripts';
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

test('a script that fails says why, line by line', () => {
  const root = writeTree({});
  useFakePrograms(root, {
    npm: ['echo "The price is wrong"', 'echo', 'echo "So is the name"', 'exit 1'],
  });
  expect(scriptProblems(root, 'check:price')).toEqual(['The price is wrong', 'So is the name']);
  useFakePrograms(root, { npm: ['exit 1'] });
  expect(scriptProblems(root, 'check:price')).toEqual(['check:price failed']);
  useFakePrograms(root, { npm: ['echo "All right"'] });
  expect(scriptProblems(root, 'check:price')).toEqual([]);
});

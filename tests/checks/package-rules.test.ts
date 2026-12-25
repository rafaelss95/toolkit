import { expect, test } from 'vitest';
import { packageProblems } from '#source/checks/package-rules';

const COMMIT_REPEAT_COUNT = 5;

test('dependencies are pinned to exact versions', () => {
  const manifest = JSON.stringify({
    dependencies: { astro: '7.4.14', 'left-pad': '^1.3.0' },
    devDependencies: { oxlint: '1.96.0', prerelease: '2.0.0-beta.1', vitest: '~5.1.2' },
    optionalDependencies: {
      branch: 'github:owner/branch#main',
      commit: `github:owner/commit#${'a1b2c3d4'.repeat(COMMIT_REPEAT_COUNT)}`,
      repository: 'github:owner/repository',
      sharp: 'latest',
    },
    peerDependencies: { typescript: '>=5' },
  });
  expect(packageProblems('package.json', manifest)).toStrictEqual([
    'package.json must pin left-pad to an exact version',
    'package.json must pin vitest to an exact version',
    'package.json must pin branch to an exact version',
    'package.json must pin repository to an exact version',
    'package.json must pin sharp to an exact version',
  ]);
  expect(packageProblems('package.json', '{')).toStrictEqual(['package.json is not valid JSON']);
  expect(packageProblems('package.json', '[]')).toStrictEqual(['package.json is not valid JSON']);
  expect(packageProblems('tsconfig.json', manifest)).toStrictEqual([]);
});

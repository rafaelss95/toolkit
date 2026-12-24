import type { SpawnSyncReturns } from 'node:child_process';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { repositoryRoot } from '#tests/repository-root';

export const CLI_PATH = join(repositoryRoot(), 'bin/toolkit.js');

export function runToolkit(
  root: string,
  commandArguments: ReadonlyArray<string>,
  environment: Readonly<Record<string, string>> = {},
): SpawnSyncReturns<string> {
  return spawnSync(process.execPath, [CLI_PATH, ...commandArguments], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, ...environment },
  });
}

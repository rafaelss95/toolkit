import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export function baseFileIdentities(root: string, baseRef: string): ReadonlyMap<string, string> {
  const identities = new Map<string, string>();
  const listing = gitText(root, ['ls-tree', '-r', '--full-tree', baseRef]);
  if (listing == null) {
    return identities;
  }
  for (const line of listing.split('\n')) {
    const [details = '', path] = line.split('\t');
    const identity = details.slice(details.lastIndexOf(' ') + 1);
    if (path == null) {
      continue;
    }
    identities.set(path, identity);
  }
  return identities;
}

export function currentFileIdentities(
  root: string,
  paths: ReadonlyArray<string>,
): ReadonlyMap<string, string> {
  const existingPaths = paths.filter((path) => existsSync(join(root, path)));
  if (existingPaths.length === 0) {
    return new Map();
  }
  const identities = execFileSync('git', ['hash-object', '--stdin-paths'], {
    cwd: root,
    encoding: 'utf8',
    input: existingPaths.join('\n'),
  }).split('\n');
  return new Map(existingPaths.map((path, index) => [path, identities[index] ?? '']));
}

export function gitText(root: string, gitArguments: ReadonlyArray<string>): string | null {
  try {
    return execFileSync('git', gitArguments, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null;
  }
}

export function repositoryPaths(root: string): ReadonlyArray<string> {
  const output = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: root,
    encoding: 'utf8',
  });
  return output.split('\n').filter((path) => path.length > 0 && existsSync(join(root, path)));
}

export type FileIdentity = { identity: string; path: string };

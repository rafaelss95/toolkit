import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const EXECUTABLE_MODE = 0o755;
const TOOLKIT_COMMAND = 'node_modules/.bin/toolkit';
const hooks = [
  { name: 'commit-msg', text: `#!/bin/sh\nexec ${TOOLKIT_COMMAND} commit-message "$1"\n` },
  { name: 'pre-commit', text: `#!/bin/sh\nexec ${TOOLKIT_COMMAND} check\n` },
] as const;

export function installHooks(root: string): ReadonlyArray<string> {
  const folder = hooksFolder(root);
  if (folder == null) {
    return [];
  }
  mkdirSync(folder, { recursive: true });
  const problems: string[] = [];
  for (const { name, text } of hooks) {
    const path = join(folder, name);
    if (existsSync(path) && !readFileSync(path, 'utf8').includes(TOOLKIT_COMMAND)) {
      problems.push(`${name} already has a hook of its own, add the line "${commandLine(text)}"`);
      continue;
    }
    writeFileSync(path, text);
    chmodSync(path, EXECUTABLE_MODE);
  }
  return problems;
}

function commandLine(text: string): string {
  const [, line = ''] = text.split('\n');
  return line.replace('exec ', '');
}

function hooksFolder(root: string): string | null {
  try {
    const folder = execFileSync('git', ['rev-parse', '--git-path', 'hooks'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return resolve(root, folder.trim());
  } catch {
    return null;
  }
}

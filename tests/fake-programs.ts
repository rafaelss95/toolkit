import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { vi } from 'vitest';

const EXECUTABLE_MODE = 0o755;
const LOG_NAME = 'calls.txt';
const PROGRAM_FOLDER = 'programs';
export const fakeProgramPaths = [LOG_NAME, PROGRAM_FOLDER] as const;

export function callsOf(root: string): string {
  const path = join(root, LOG_NAME);
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

export function useFakePrograms(
  root: string,
  programs: Readonly<Record<string, ReadonlyArray<string>>>,
): void {
  const folder = join(root, PROGRAM_FOLDER);
  mkdirSync(folder, { recursive: true });
  for (const [name, lines] of Object.entries(programs)) {
    const log = `printf '%s\\n' "${name} $*" >> "${join(root, LOG_NAME)}"`;
    const path = join(folder, name);
    writeFileSync(path, ['#!/bin/sh', log, ...lines, ''].join('\n'));
    chmodSync(path, EXECUTABLE_MODE);
  }
  vi.stubEnv('PATH', `${folder}:${process.env.PATH ?? ''}`);
}

import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { vi } from 'vitest';

const EXECUTABLE_MODE = 0o755;
const logName = 'calls.txt';
const programFolder = 'programs';
export const fakeProgramPaths = [logName, programFolder] as const;

export function callsOf(root: string): string {
  const path = join(root, logName);
  return existsSync(path) ? readFileSync(path, 'utf8') : '';
}

export function useFakePrograms(
  root: string,
  programs: Readonly<Record<string, ReadonlyArray<string>>>,
): void {
  const folder = join(root, programFolder);
  mkdirSync(folder, { recursive: true });
  for (const [name, lines] of Object.entries(programs)) {
    const log = `printf '%s\\n' "${name} $*" >> "${join(root, logName)}"`;
    const path = join(folder, name);
    writeFileSync(path, ['#!/bin/sh', log, ...lines, ''].join('\n'));
    chmodSync(path, EXECUTABLE_MODE);
  }
  vi.stubEnv('PATH', `${folder}:${process.env.PATH ?? ''}`);
}

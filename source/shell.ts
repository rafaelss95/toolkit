import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

export function commandLines(command: ShellCommand): ReadonlyArray<string> {
  return commandText(command)
    .split('\n')
    .filter((line) => line.length > 0);
}

export function commandText({ parameters, program, root }: ShellCommand): string {
  return execFileSync(program, [...parameters], { cwd: root, encoding: 'utf8' }).trim();
}

export function isCommandSuccessful({ parameters, program, root }: ShellCommand): boolean {
  return spawnSync(program, [...parameters], { cwd: root, stdio: 'ignore' }).status === 0;
}

export function runCommand({ parameters, program, root }: ShellCommand): void {
  execFileSync(program, [...parameters], { cwd: root, stdio: 'inherit' });
}

export function setStepOutput(name: string, value: string): void {
  const outputPath = process.env.GITHUB_OUTPUT ?? '';
  if (outputPath.length === 0) {
    return;
  }
  appendFileSync(outputPath, `${name}=${value}\n`);
}

export type ShellCommand = { parameters: ReadonlyArray<string>; program: string; root: string };

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { appendFileSync } from 'node:fs';

export function commandLines(command: ShellCommand): ReadonlyArray<string> {
  return commandText(command)
    .split('\n')
    .filter((line) => line.length > 0);
}

export async function commandResult({
  parameters,
  program,
  root,
}: ShellCommand): Promise<CommandResult> {
  const child = spawn(program, [...parameters], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const chunks: Buffer[] = [];
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
    });
  }
  await once(child, 'close');
  return { exitCode: child.exitCode ?? 1, output: Buffer.concat(chunks).toString('utf8') };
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

export type CommandResult = { exitCode: number; output: string };

export type ShellCommand = { parameters: ReadonlyArray<string>; program: string; root: string };

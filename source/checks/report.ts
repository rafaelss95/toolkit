export function reportProblems(problems: ReadonlyArray<string>): number {
  if (problems.length === 0) {
    return 0;
  }
  process.stdout.write(`${problems.join('\n')}\n`);
  return 1;
}

import { isTestFile } from '#source/checks/file-kinds';

const flakyHabits = [
  { pattern: /\bMath\.random\s*\(/u, problem: 'depends on chance' },
  {
    pattern: /\bnetworkidle\b/u,
    problem: 'waits for the network to go quiet instead of a condition',
  },
  { pattern: /\.only\s*\(/u, problem: 'focuses a test and skips the rest' },
  { pattern: /\bpage\.pause\s*\(/u, problem: 'stops for a debugger' },
  { pattern: /\bretries\s*:/u, problem: 'retries a test instead of fixing it' },
  { pattern: /\bsetTimeout\s*\(/u, problem: 'waits on a timer instead of a condition' },
  { pattern: /\bwaitForTimeout\s*\(/u, problem: 'waits for a fixed time instead of a condition' },
] as const;

export function flakyTestProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isTestFile(filePath)) {
    return [];
  }
  const problems: string[] = [];
  for (const { pattern, problem } of flakyHabits) {
    if (!pattern.test(text)) {
      continue;
    }
    problems.push(`${filePath} ${problem}`);
  }
  return problems;
}

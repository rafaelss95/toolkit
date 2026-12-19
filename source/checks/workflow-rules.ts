import { isWorkflowFile } from '#source/checks/file-kinds';

const DRAFT_CONDITION = 'github.event.pull_request.draft == false';
const jobNamePattern = /^ {2}([a-z0-9-]+):\s*$/u;
const runStepPattern = /^\s*- run: (npm run [\w:-]+|npm test)\s*$/u;
const setupCommands = new Set<string>(['npm run build']);
const pullRequestTypes = ['opened', 'ready_for_review', 'reopened', 'synchronize'] as const;

export function workflowProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isWorkflowFile(filePath) || !/^on:/mu.test(text) || !/^[ \t]*pull_request:/mu.test(text)) {
    return [];
  }
  const problems: string[] = [];
  for (const type of pullRequestTypes) {
    if (new RegExp(`^[ \\t]*-[ \\t]+${type}[ \\t]*$`, 'mu').test(text)) {
      continue;
    }
    problems.push(`${filePath} pull_request trigger is missing ${type}`);
  }
  if (!text.includes('cancel-in-progress: true')) {
    problems.push(`${filePath} does not cancel the older run`);
  }
  for (const [name, body] of jobBodies(text)) {
    problems.push(...unsortedStepProblems(filePath, name, body));
    if (body.includes(DRAFT_CONDITION)) {
      continue;
    }
    problems.push(`${filePath} job ${name} runs on a draft pull request`);
  }
  return problems;
}

function unsortedStepProblems(filePath: string, name: string, body: string): ReadonlyArray<string> {
  const problems: string[] = [];
  let group: string[] = [];
  for (const line of [body.split('\n'), ['']].flat()) {
    const [, command] = runStepPattern.exec(line) ?? [];
    if (command != null && !setupCommands.has(command)) {
      group.push(command);
      continue;
    }
    if (group.join('\n') !== group.toSorted().join('\n')) {
      problems.push(`${filePath} job ${name} runs ${group.join(', ')} out of alphabetical order`);
    }
    group = [];
  }
  return problems;
}

function jobBodies(text: string): ReadonlyMap<string, string> {
  const [, jobs = ''] = text.split(/^jobs:\s*$/mu);
  const bodies = new Map<string, string>();
  let currentName = '';
  for (const line of jobs.split('\n')) {
    const [, name] = jobNamePattern.exec(line) ?? [];
    if (name != null) {
      currentName = name;
      bodies.set(name, '');
      continue;
    }
    if (currentName.length > 0) {
      bodies.set(currentName, `${bodies.get(currentName) ?? ''}${line}\n`);
    }
  }
  return bodies;
}

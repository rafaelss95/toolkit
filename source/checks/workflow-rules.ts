import { isWorkflowFile } from '#source/checks/file-kinds';
import { isSorted } from '#source/checks/sorted-texts';

const JOBS_LINE_PATTERN = /^jobs:\s*$/mu;
const PULL_REQUEST_PATTERN = /^[ \t]*pull_request:/mu;
const TRIGGER_PATTERN = /^on:/mu;
const ALL_CHECKS_JOB_NAME = 'all-checks';
const DRAFT_CONDITION = 'github.event.pull_request.draft == false';
const EXPRESSION_PATTERN = /\$\{\{.*?\}\}/gu;
const INLINE_CODE_PATTERN = /^\s*(?:- )?run: (?:[|>]|.*(?:&&|\|\||[;|`]|\$\())/u;
const JOB_NAME_PATTERN = /^ {2}([a-z0-9-]+):\s*$/u;
const RUN_STEP_PATTERN = /^\s*- run: (npm run [\w:-]+|npm test)\s*$/u;
const setupCommands = new Set<string>(['npm run build']);
const pullRequestTypes = ['opened', 'ready_for_review', 'reopened', 'synchronize'] as const;

export function workflowProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isWorkflowFile(filePath) || !TRIGGER_PATTERN.test(text)) {
    return [];
  }
  const problems = inlineCodeProblems(filePath, text);
  if (!PULL_REQUEST_PATTERN.test(text)) {
    return problems;
  }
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
  return [problems, uncountedJobProblems(filePath, text)].flat();
}

function inlineCodeProblems(filePath: string, text: string): string[] {
  const problems: string[] = [];
  for (const [index, line] of text.split('\n').entries()) {
    if (!INLINE_CODE_PATTERN.test(line.replaceAll(EXPRESSION_PATTERN, ''))) {
      continue;
    }
    problems.push(
      `${filePath}:${String(index + 1)} has code in the workflow, move it to a script file`,
    );
  }
  return problems;
}

function uncountedJobProblems(filePath: string, text: string): ReadonlyArray<string> {
  const bodies = jobBodies(text);
  const allChecksBody = bodies.get(ALL_CHECKS_JOB_NAME);
  if (allChecksBody == null) {
    return [];
  }
  const problems: string[] = [];
  for (const name of bodies.keys()) {
    if (name === ALL_CHECKS_JOB_NAME || allChecksBody.includes(`      - ${name}\n`)) {
      continue;
    }
    problems.push(`${filePath} job ${ALL_CHECKS_JOB_NAME} does not wait for ${name}`);
  }
  return problems;
}

function unsortedStepProblems(filePath: string, name: string, body: string): ReadonlyArray<string> {
  const problems: string[] = [];
  let group: string[] = [];
  for (const line of [body.split('\n'), ['']].flat()) {
    const [, command] = RUN_STEP_PATTERN.exec(line) ?? [];
    if (command != null && !setupCommands.has(command)) {
      group.push(command);
      continue;
    }
    if (!isSorted(group)) {
      problems.push(`${filePath} job ${name} runs ${group.join(', ')} out of alphabetical order`);
    }
    group = [];
  }
  return problems;
}

function jobBodies(text: string): ReadonlyMap<string, string> {
  const [, jobs = ''] = text.split(JOBS_LINE_PATTERN);
  const bodies = new Map<string, string>();
  let currentName = '';
  for (const line of jobs.split('\n')) {
    const [, name] = JOB_NAME_PATTERN.exec(line) ?? [];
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

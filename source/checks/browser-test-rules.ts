import { isBrowserTestFile } from '#source/checks/file-kinds';

const DISPATCH_EVENT_PATTERN = /\bdispatchEvent\s*\(/u;
const EVALUATED_NAME_PATTERN =
  /\.evaluate(?:All)?\s*\(\s*(?:[A-Za-z_]\w*\.)?([A-Za-z_]\w*)\s*[,)]/u;
const EVALUATE_PATTERN = /\.evaluate(?:All)?\s*\(/gu;
const FORCED_ACTION_PATTERN = /force\s*:\s*true/u;
const STYLE_LOCATOR_PATTERN = /locator\(\s*['"`][#.]/u;
const EVALUATE_SOURCE_WINDOW_LENGTH = 4000;
const layoutActions = [
  'classList',
  'click(',
  'dispatchEvent',
  'setAttribute',
  'setProperty',
] as const;
const layoutReads = [
  'clientWidth',
  'complete',
  'getAnimations',
  'getBBox',
  'getBoundingClientRect',
  'getComputedStyle',
  'naturalWidth',
  'querySelector',
  'querySelectorAll',
  'scrollWidth',
] as const;

export function browserTestProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isBrowserTestFile(filePath)) {
    return [];
  }
  const problems: string[] = [];
  if (FORCED_ACTION_PATTERN.test(text)) {
    problems.push(`${filePath} forces a pointer action`);
  }
  if (DISPATCH_EVENT_PATTERN.test(text)) {
    problems.push(`${filePath} dispatches a synthetic event`);
  }
  if (STYLE_LOCATOR_PATTERN.test(text)) {
    problems.push(`${filePath} uses a class or id locator`);
  }
  if (hasActionEvaluate(text)) {
    problems.push(`${filePath} uses evaluate for an action`);
  }
  return problems;
}

function braceBody(text: string, open: number): string {
  let depth = 0;
  for (let index = open; index < text.length; index += 1) {
    const character = text.charAt(index);
    if (character === '{') {
      depth += 1;
    } else if (character === '}' && depth === 1) {
      return text.slice(open, index + 1);
    } else if (character === '}') {
      depth -= 1;
    }
  }
  return text.slice(open);
}

function evaluateSlice(text: string, start: number): string {
  const end = Math.min(text.length, start + EVALUATE_SOURCE_WINDOW_LENGTH);
  let depth = 0;
  for (let index = text.indexOf('(', start); index !== -1 && index < end; index += 1) {
    const character = text.charAt(index);
    if (character === '(') {
      depth += 1;
    } else if (character === ')' && depth === 1) {
      return text.slice(start, index + 1);
    } else if (character === ')') {
      depth -= 1;
    }
  }
  return text.slice(start, end);
}

function hasActionEvaluate(text: string): boolean {
  for (const match of text.matchAll(EVALUATE_PATTERN)) {
    const slice = evaluateSlice(text, match.index);
    const named = namedFunctionBody(text, slice);
    if (!isLayoutRead(named ?? slice)) {
      return true;
    }
  }
  return false;
}

function isLayoutRead(body: string): boolean {
  return (
    layoutReads.some((name) => body.includes(name)) &&
    !layoutActions.some((name) => body.includes(name))
  );
}

function namedFunctionBody(text: string, slice: string): string | null {
  const [, name] = EVALUATED_NAME_PATTERN.exec(slice) ?? [];
  if (name == null) {
    return null;
  }
  const start = text.indexOf(`function ${name}`);
  const open = start === -1 ? -1 : text.indexOf('{', start);
  return open === -1 ? null : braceBody(text, open);
}

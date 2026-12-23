import { blankedStrings, withoutComments } from '#source/checks/css-text';
import { relativePath } from '#source/checks/file-kinds';

const COMBINATOR_PATTERN = /[\s+>~]/u;
const ROOT_AND_FILE_SEGMENT_COUNT = 2;
const checkedRootNames = new Set<string>([
  '.github',
  'docs',
  'public',
  'scripts',
  'source',
  'src',
  'tests',
]);
const MAXIMUM_DEPTH = 3;

export function cssDepthProblems(filePath: string, style: string): ReadonlyArray<string> {
  const problems: string[] = [];
  const parentDepths: number[] = [];
  let buffer = '';
  for (const character of withoutComments(blankedStrings(style))) {
    switch (character) {
      case ';':
        buffer = '';
        continue;
      case '{': {
        const selector = buffer.trim();
        const ownDepth = selector.startsWith('@') ? 0 : deepestSelectorDepth(selector);
        const depth = parentDepths.reduce(
          (accumulator, parentDepth) => accumulator + parentDepth,
          ownDepth,
        );
        if (ownDepth > 0 && depth > MAXIMUM_DEPTH) {
          problems.push(`${filePath} selector is nested ${String(depth)} levels deep`);
        }
        parentDepths.push(ownDepth);
        buffer = '';
        continue;
      }
      case '}':
        parentDepths.pop();
        buffer = '';
        continue;
    }
    buffer += character;
  }
  return problems;
}

export function folderDepthProblems(
  root: string,
  filePaths: ReadonlyArray<string>,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const filePath of filePaths) {
    const path = relativePath(root, filePath);
    const segments = path.split('/');
    const [rootName = ''] = segments;
    const folderDepth = segments.length - ROOT_AND_FILE_SEGMENT_COUNT;
    if (checkedRootNames.has(rootName) && folderDepth > MAXIMUM_DEPTH) {
      problems.push(`${path} is nested more than ${String(MAXIMUM_DEPTH)} folders deep`);
    }
  }
  return problems;
}

function compoundCount(selector: string): number {
  let count = 0;
  let buffer = '';
  let bracketDepth = 0;
  for (const character of `${selector} `) {
    if (character === '(' || character === '[') {
      bracketDepth += 1;
    } else if ((character === ')' || character === ']') && bracketDepth > 0) {
      bracketDepth -= 1;
    } else if (bracketDepth === 0 && COMBINATOR_PATTERN.test(character)) {
      count += buffer.trim().length > 0 ? 1 : 0;
      buffer = '';
      continue;
    }
    buffer += character;
  }
  return count;
}

function deepestSelectorDepth(selector: string): number {
  let deepest = 0;
  let buffer = '';
  let parenthesisDepth = 0;
  for (const character of `${selector},`) {
    if (character === '(') {
      parenthesisDepth += 1;
    } else if (character === ')' && parenthesisDepth > 0) {
      parenthesisDepth -= 1;
    } else if (character === ',' && parenthesisDepth === 0) {
      deepest = Math.max(deepest, compoundCount(buffer));
      buffer = '';
      continue;
    }
    buffer += character;
  }
  return deepest;
}

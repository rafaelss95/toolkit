import type { Rule } from 'postcss';
import { parse } from 'postcss';
import selectorParser from 'postcss-selector-parser';
import { closestRule, selectorCompounds } from '#source/checks/css-tree';
import { relativePath } from '#source/checks/file-kinds';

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
  parse(style).walkRules((rule) => {
    const depth = ruleDepth(rule);
    if (depth > MAXIMUM_DEPTH) {
      problems.push(`${filePath} selector is nested ${String(depth)} levels deep`);
    }
  });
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

function ruleDepth(rule: Rule): number {
  const parent = closestRule(rule);
  const compoundCounts = selectorParser()
    .astSync(rule)
    .nodes.map((selector) => selectorCompounds(selector).length);
  return Math.max(...compoundCounts) + (parent == null ? 0 : ruleDepth(parent));
}

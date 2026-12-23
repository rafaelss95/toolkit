import type { ChildNode } from 'postcss';
import { parse } from 'postcss';
import { startLineNumber } from '#source/checks/css-tree';

const PROPERTY = 'user-select';
const SAFARI_PROPERTY = '-webkit-user-select';

export function userSelectProblems(filePath: string, style: string): ReadonlyArray<string> {
  const problems: string[] = [];
  parse(style).walkDecls(PROPERTY, (declaration) => {
    const siblings: ReadonlyArray<ChildNode> = declaration.parent?.nodes ?? [];
    const hasSafariTwin = siblings.some(
      (node) =>
        node.type === 'decl' && node.prop === SAFARI_PROPERTY && node.value === declaration.value,
    );
    if (hasSafariTwin) {
      return;
    }
    problems.push(
      `${filePath}:${String(startLineNumber(declaration))} sets ${PROPERTY} without ${SAFARI_PROPERTY}: ${declaration.value} beside it, which Safari needs`,
    );
  });
  return problems;
}

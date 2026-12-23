import type { ChildNode } from 'postcss';
import { parse } from 'postcss';
import { startLineNumber } from '#source/checks/css-tree';

const property = 'user-select';
const safariProperty = '-webkit-user-select';

export function userSelectProblems(filePath: string, style: string): ReadonlyArray<string> {
  const problems: string[] = [];
  parse(style).walkDecls(property, (declaration) => {
    const siblings: ReadonlyArray<ChildNode> = declaration.parent?.nodes ?? [];
    const hasSafariTwin = siblings.some(
      (node) =>
        node.type === 'decl' && node.prop === safariProperty && node.value === declaration.value,
    );
    if (hasSafariTwin) {
      return;
    }
    problems.push(
      `${filePath}:${String(startLineNumber(declaration))} sets ${property} without ${safariProperty}: ${declaration.value} beside it, which Safari needs`,
    );
  });
  return problems;
}

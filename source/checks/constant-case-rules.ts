import typescript from 'typescript';
import { descendants } from '#source/checks/syntax-tree';

const upperCasePattern = /^[A-Z][A-Z\d]*(?:_[A-Z\d]+)*$/u;
const frameworkExportNames = new Set<string>(['DELETE', 'GET', 'PATCH', 'POST', 'PUT']);

export function constantCaseProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const node of descendants(source)) {
    const name = constantName(node);
    if (name != null && upperCasePattern.test(name) && !frameworkExportNames.has(name)) {
      problems.push(`${filePath} names the constant ${name} in upper case, write it in camelCase`);
    }
  }
  return problems;
}

function constantName(node: typescript.Node): string | null {
  if (!typescript.isVariableDeclaration(node) || !typescript.isIdentifier(node.name)) {
    return null;
  }
  const isConstant = (node.parent.flags & typescript.NodeFlags.Const) !== 0;
  return isConstant ? node.name.text : null;
}

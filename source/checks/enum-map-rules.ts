import typescript from 'typescript';
import { descendants, isNamedVariable } from '#source/checks/syntax-tree';

const ENUM_MEMBER_PATTERN = /^(?<name>[A-Z][A-Za-z\d]*)\.[A-Z][A-Z\d_]*$/u;

export function enumMapProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const node of descendants(source)) {
    if (!isNamedVariable(node) || node.type != null || node.initializer == null) {
      continue;
    }
    const enumName = mappedEnumName(node.initializer);
    if (enumName == null) {
      continue;
    }
    problems.push(
      `${source.fileName} maps ${enumName} in ${node.name.text} without a check, end it with satisfies Record<${enumName}, ...>`,
    );
  }
  return problems;
}

function mappedEnumName(initializer: typescript.Expression): string | null {
  const map = typescript.isAsExpression(initializer) ? initializer.expression : initializer;
  if (!typescript.isObjectLiteralExpression(map)) {
    return null;
  }
  for (const { name } of map.properties) {
    if (name == null || !typescript.isComputedPropertyName(name)) {
      continue;
    }
    const { groups } = ENUM_MEMBER_PATTERN.exec(name.expression.getText()) ?? {};
    if (groups?.name != null) {
      return groups.name;
    }
  }
  return null;
}

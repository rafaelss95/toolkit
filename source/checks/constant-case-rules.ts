import typescript from 'typescript';
import type { ProjectScripts } from '#source/checks/project-program';
import type { NamedVariable } from '#source/checks/syntax-tree';
import { frameworkFunctionNames, frameworkValueNames } from '#source/checks/framework-names';
import {
  descendants,
  isConst,
  isNamedVariable,
  isTopLevelVariable,
} from '#source/checks/syntax-tree';

const UPPER_CASE_PATTERN = /^[A-Z][A-Z\d]*(?:_[A-Z\d]+)*$/u;
const singleValueClassNames = new Set<string>(['Date', 'RegExp']);

export function constantCaseProblems({ checker, scripts }: ProjectScripts): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const { filePath, isModule, source } of scripts) {
    for (const declaration of constantDeclarations(source)) {
      const { name } = declaration;
      if (!isModule || !isTopLevelVariable(declaration)) {
        problems.push(...innerNameProblems(filePath, name.text));
        continue;
      }
      const type = checker.getTypeAtLocation(name);
      if (!isUnknown(type) && !isFrameworkName(name.text)) {
        problems.push(...topLevelNameProblems(filePath, name.text, type));
      }
    }
  }
  return problems;
}

function constantDeclarations(source: typescript.SourceFile): ReadonlyArray<NamedVariable> {
  return descendants(source).flatMap((node) =>
    isNamedVariable(node) && isConst(node) ? [node] : [],
  );
}

function innerNameProblems(filePath: string, name: string): ReadonlyArray<string> {
  return UPPER_CASE_PATTERN.test(name)
    ? [`${filePath} names ${name} in upper case, but it is not at the top level of a module`]
    : [];
}

function isFrameworkName(name: string): boolean {
  return frameworkFunctionNames.has(name) || frameworkValueNames.has(name);
}

function isSingleValue(type: typescript.Type): boolean {
  const singleFlags =
    typescript.TypeFlags.BigIntLike |
    typescript.TypeFlags.BooleanLike |
    typescript.TypeFlags.NumberLike |
    typescript.TypeFlags.StringLike;
  const emptyFlags = typescript.TypeFlags.Null | typescript.TypeFlags.Undefined;
  const parts = type.isUnion() ? type.types : [type];
  return parts.every(
    (part) =>
      (part.flags & (emptyFlags | singleFlags)) !== 0 ||
      singleValueClassNames.has(part.getSymbol()?.name ?? ''),
  );
}

function isUnknown(type: typescript.Type): boolean {
  return (type.flags & (typescript.TypeFlags.Any | typescript.TypeFlags.Unknown)) !== 0;
}

function topLevelNameProblems(
  filePath: string,
  name: string,
  type: typescript.Type,
): ReadonlyArray<string> {
  const isUpperCase = UPPER_CASE_PATTERN.test(name);
  if (isSingleValue(type)) {
    return isUpperCase
      ? []
      : [`${filePath} names the top level value ${name} in camelCase, write it in upper case`];
  }
  return isUpperCase
    ? [`${filePath} names ${name} in upper case, which is not for a list, an object, or a function`]
    : [];
}

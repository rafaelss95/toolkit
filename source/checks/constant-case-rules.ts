import { join } from 'node:path';
import typescript from 'typescript';
import { frontmatterSection } from '#source/checks/astro-sections';
import { isAstroFile } from '#source/checks/file-kinds';
import { readSourceTexts } from '#source/checks/files';
import { frameworkFunctionNames, frameworkValueNames } from '#source/checks/framework-names';
import { descendants, parsedSource } from '#source/checks/syntax-tree';

const UPPER_CASE_PATTERN = /^[A-Z][A-Z\d]*(?:_[A-Z\d]+)*$/u;
const singleValueClassNames = new Set<string>(['Date', 'RegExp']);

export function constantCaseProblems(root: string): ReadonlyArray<string> {
  const problems = readSourceTexts(root).flatMap(({ filePath, text }) =>
    isAstroFile(filePath) ? frontmatterProblems(filePath, text) : [],
  );
  const program = projectProgram(root);
  const checker = program.getTypeChecker();
  for (const source of program.getSourceFiles()) {
    if (source.isDeclarationFile || program.isSourceFileFromExternalLibrary(source)) {
      continue;
    }
    for (const declaration of constantDeclarations(source)) {
      const { name } = declaration;
      const type = checker.getTypeAtLocation(name);
      if (!isTopLevel(declaration)) {
        problems.push(...innerNameProblems(source.fileName, name.text));
      } else if (!isUnknown(type) && !isFrameworkName(name.text)) {
        problems.push(...topLevelNameProblems(source.fileName, name.text, type));
      }
    }
  }
  return problems;
}

function constantDeclarations(source: typescript.SourceFile): ReadonlyArray<NamedDeclaration> {
  return descendants(source).filter(
    (node): node is NamedDeclaration =>
      typescript.isVariableDeclaration(node) &&
      typescript.isIdentifier(node.name) &&
      (node.parent.flags & typescript.NodeFlags.Const) !== 0,
  );
}

function frontmatterProblems(filePath: string, text: string): ReadonlyArray<string> {
  const frontmatter = frontmatterSection(text);
  if (frontmatter == null) {
    return [];
  }
  const source = parsedSource(filePath, frontmatter.text, frontmatter.kind);
  return constantDeclarations(source).flatMap(({ name }) => innerNameProblems(filePath, name.text));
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

function isTopLevel(declaration: NamedDeclaration): boolean {
  const statement = declaration.parent.parent;
  return typescript.isVariableStatement(statement) && typescript.isSourceFile(statement.parent);
}

function isUnknown(type: typescript.Type): boolean {
  return (type.flags & (typescript.TypeFlags.Any | typescript.TypeFlags.Unknown)) !== 0;
}

function projectProgram(root: string): typescript.Program {
  const path = join(root, 'tsconfig.json');
  const source = typescript.readJsonConfigFile(path, (file) => typescript.sys.readFile(file));
  const { fileNames, options } = typescript.parseJsonSourceFileConfigFileContent(
    source,
    typescript.sys,
    root,
  );
  return typescript.createProgram(fileNames, options);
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

type IdentifierName = { name: typescript.Identifier };
type NamedDeclaration = IdentifierName & typescript.VariableDeclaration;

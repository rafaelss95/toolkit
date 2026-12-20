import typescript from 'typescript';
import { isCopyFile } from '#source/checks/file-kinds';
import { configuration } from '#source/configuration';

const ENUM_MEMBER_PATTERN = /^[A-Z][A-Z\d_]*$/u;
const LETTER_PATTERN = /\p{L}/u;
const visibleAttributeNames = new Set<string>(['alt', 'aria-label', 'placeholder', 'title']);

export function typescriptProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const problems: string[] = [];
  if (hasComment(source)) {
    problems.push(`${filePath} has a comment`);
  }
  const isCopy = isCopyFile(filePath);
  const visit = (node: typescript.Node): void => {
    if (typescript.isEnumDeclaration(node)) {
      problems.push(...enumMemberProblems(filePath, node));
    }
    if (typescript.isInterfaceDeclaration(node)) {
      problems.push(`${filePath} uses an interface where a type is required`);
    }
    if (
      typescript.isUnionTypeNode(node) &&
      node.types.every((part) => typescript.isLiteralTypeNode(part))
    ) {
      problems.push(`${filePath} uses a literal union where an enum is required`);
    }
    if (typescript.isJsxAttribute(node) && node.name.getText(source) === 'style') {
      problems.push(`${filePath} uses an inline style`);
    }
    if (!isCopy && hasVisibleText(node, source)) {
      problems.push(`${filePath} has visible text outside ${configuration().copyFile}`);
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return problems;
}

function enumMemberProblems(
  filePath: string,
  declaration: typescript.EnumDeclaration,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const member of declaration.members) {
    if (!typescript.isIdentifier(member.name) || ENUM_MEMBER_PATTERN.test(member.name.text)) {
      continue;
    }
    problems.push(`${filePath} uses a lowercase enum member ${member.name.text}`);
  }
  return problems;
}

function hasComment(source: typescript.SourceFile): boolean {
  const text = source.getFullText();
  let hasFound = false;
  const visit = (node: typescript.Node): void => {
    if (hasFound) {
      return;
    }
    const leading = typescript.getLeadingCommentRanges(text, node.pos) ?? [];
    const trailing = typescript.getTrailingCommentRanges(text, node.end) ?? [];
    if (leading.length > 0 || trailing.length > 0) {
      hasFound = true;
      return;
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return hasFound;
}

function hasVisibleText(node: typescript.Node, source: typescript.SourceFile): boolean {
  if (typescript.isJsxText(node)) {
    return LETTER_PATTERN.test(node.getText(source));
  }
  if (
    !typescript.isJsxAttribute(node) ||
    !visibleAttributeNames.has(node.name.getText(source)) ||
    node.initializer == null ||
    !typescript.isStringLiteral(node.initializer)
  ) {
    return false;
  }
  return LETTER_PATTERN.test(node.initializer.text);
}

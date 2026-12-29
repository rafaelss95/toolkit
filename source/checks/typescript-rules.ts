import typescript from 'typescript';
import { isAttributeOrder } from '#source/checks/attribute-order';
import { isCopyFile } from '#source/checks/file-kinds';
import { descendants, lineNumberOf, tokensOf } from '#source/checks/syntax-tree';
import { configuration } from '#source/configuration';

const ENUM_MEMBER_PATTERN = /^[A-Z][A-Z\d_]*$/u;
const LETTER_PATTERN = /\p{L}/u;
const visibleAttributeNames = new Set<string>(['alt', 'aria-label', 'placeholder', 'title']);

export function typescriptProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  const { fileName: filePath } = source;
  const problems: string[] = [];
  if (hasComment(source)) {
    problems.push(`${filePath} has a comment`);
  }
  const isCopy = isCopyFile(filePath);
  for (const node of descendants(source)) {
    if (typescript.isEnumDeclaration(node)) {
      problems.push(...enumMemberProblems(filePath, node));
    }
    if (
      typescript.isUnionTypeNode(node) &&
      node.types.every((part) => typescript.isLiteralTypeNode(part))
    ) {
      problems.push(`${filePath} uses a literal union where an enum is required`);
    }
    if (typescript.isJsxAttributes(node)) {
      problems.push(...attributeProblems(node, source));
    }
    if (!isCopy && hasVisibleText(node, source)) {
      problems.push(`${filePath} has visible text outside ${configuration().copyFile}`);
    }
  }
  return problems;
}

function attributeProblems(
  attributes: typescript.JsxAttributes,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const { fileName: filePath } = source;
  const names = attributes.properties.flatMap((property) =>
    typescript.isJsxAttribute(property) ? [property.name.getText(source)] : [],
  );
  const problems = names.includes('style') ? [`${filePath} uses an inline style`] : [];
  if (names.length === attributes.properties.length && !isAttributeOrder(names)) {
    problems.push(
      `${filePath}:${String(lineNumberOf(attributes))} must sort the attributes alphabetically on <${attributes.parent.tagName.getText(source)}>`,
    );
  }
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
  return tokensOf(source).some(
    (token) =>
      !typescript.isJsxText(token) &&
      (typescript.getLeadingCommentRanges(text, token.pos) != null ||
        typescript.getTrailingCommentRanges(text, token.pos) != null),
  );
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

import typescript from 'typescript';
import { blankedStrings, splitOutsideGroups } from '#source/checks/css-text';
import { isTestFile } from '#source/checks/file-kinds';
import { markupTags } from '#source/checks/html-tags';
import { descendants, placeOf } from '#source/checks/syntax-tree';

const COMPUTED_MARK = '\u{E000}';
const DECLARATION_END_PATTERN = /[();]/gu;
const STYLE_PATTERN = /\bstyle\s*=/iu;

export function textStyleProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  if (isTestFile(source.fileName)) {
    return [];
  }
  return descendants(source).flatMap((node) =>
    fixedDeclarations(markupText(node)).map(
      (declaration) =>
        `${placeOf(node)} writes the fixed style ${declaration} in markup, move it to a class`,
    ),
  );
}

function declarationsOf(style: string): ReadonlyArray<string> {
  let start = 0;
  return splitOutsideGroups(blankedStrings(style), DECLARATION_END_PATTERN).map(({ length }) => {
    const declaration = style.slice(start, start + length).trim();
    start += length + 1;
    return declaration;
  });
}

function fixedDeclarations(markup: string): ReadonlyArray<string> {
  if (!STYLE_PATTERN.test(markup)) {
    return [];
  }
  const declarations = markupTags(markup).flatMap(({ attributes }) =>
    declarationsOf(attributes.get('style') ?? ''),
  );
  return declarations.filter(
    (declaration) => declaration.length > 0 && !declaration.includes(COMPUTED_MARK),
  );
}

function markupText(node: typescript.Node): string {
  if (typescript.isStringLiteralLike(node)) {
    return node.text;
  }
  return typescript.isTemplateExpression(node)
    ? [node.head.text, node.templateSpans.map(({ literal }) => literal.text)]
        .flat()
        .join(COMPUTED_MARK)
    : '';
}

import typescript from 'typescript';
import { isTestFile } from '#source/checks/file-kinds';
import { descendants, placeOf } from '#source/checks/syntax-tree';

const COMPUTED_MARK = '\0';
const STYLE_ATTRIBUTE_PATTERN =
  /<[a-z][^<>]*?\sstyle\s*=\s*(?:"(?<double>[^"]*)"|'(?<single>[^']*)')/giu;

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

function fixedDeclarations(markup: string): ReadonlyArray<string> {
  const declarations: string[] = [];
  for (const { groups } of markup.matchAll(STYLE_ATTRIBUTE_PATTERN)) {
    const style = groups?.double ?? groups?.single ?? '';
    declarations.push(...style.split(';').map((declaration) => declaration.trim()));
  }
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

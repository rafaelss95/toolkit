import typescript from 'typescript';
import type { SourceText } from '#source/checks/files';
import { isMainCopyFile, isMarkupFile } from '#source/checks/file-kinds';
import { markupTags, tagContent } from '#source/checks/markup-tags';
import { descendants, parsedSource } from '#source/checks/syntax-tree';
import { configuration } from '#source/configuration';

const DIALOG_NAME_PATTERN = /dialog$/iu;
const DIALOG_ROLE_PATTERN = /\srole="(?:alert)?dialog"/u;
const HEADING_PATTERN = /<h[1-6]\b[^>]*>\s*\{\s*\w+\.text\.(?<key>\w+)\s*\}/gu;
const QUESTION_MARK = '?';
const TITLE_ATTRIBUTE_PATTERN =
  /<\w*Dialog\b[^>]*?\b(?:heading|title)=\{\s*\w+\.text\.(?<key>\w+)\s*\}/gu;
const TITLE_KEY_PATTERN = /(?:dialog|modal)\w*(?:heading|title)$/iu;

export function dialogTitleProblems(sourceTexts: ReadonlyArray<SourceText>): ReadonlyArray<string> {
  const copyFile = sourceTexts.find(({ filePath }) => isMainCopyFile(filePath));
  if (copyFile == null) {
    return [];
  }
  const questionKeys = new Set(questionTextKeys(copyFile));
  const titleKeys = new Set([...questionKeys].filter((key) => TITLE_KEY_PATTERN.test(key)));
  for (const { filePath, text } of sourceTexts) {
    if (!isMarkupFile(filePath)) {
      continue;
    }
    const titles = [
      [...dialogContent(text).matchAll(HEADING_PATTERN)],
      [...text.matchAll(TITLE_ATTRIBUTE_PATTERN)],
    ].flat();
    for (const { groups } of titles) {
      const key = groups?.key ?? '';
      if (!questionKeys.has(key)) {
        continue;
      }
      titleKeys.add(key);
    }
  }
  return Array.from(
    titleKeys,
    (key) =>
      `${configuration().copyFile} asks a question in the dialog title ${key}, name the operation and ask in the text below`,
  );
}

function dialogContent(text: string): string {
  return markupTags(text)
    .flatMap((tag) =>
      DIALOG_NAME_PATTERN.test(tag.name) || DIALOG_ROLE_PATTERN.test(tag.text)
        ? [tagContent(text, tag) ?? '']
        : [],
    )
    .join('\n');
}

function questionTextKeys({ filePath, text }: SourceText): ReadonlyArray<string> {
  return descendants(parsedSource(filePath, text)).flatMap((node) =>
    typescript.isPropertyAssignment(node) &&
    typescript.isIdentifier(node.name) &&
    typescript.isStringLiteralLike(node.initializer) &&
    node.initializer.text.trim().endsWith(QUESTION_MARK)
      ? [node.name.text]
      : [],
  );
}

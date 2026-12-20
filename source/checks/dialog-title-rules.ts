import typescript from 'typescript';
import type { SourceText } from '#source/checks/files';
import { isCopyFile, isMarkupFile } from '#source/checks/file-kinds';
import { markupTags, tagContent } from '#source/checks/markup-tags';
import { descendants, parsedSource } from '#source/checks/syntax-tree';
import { configuration } from '#source/configuration';

const dialogNamePattern = /dialog$/iu;
const dialogRolePattern = /\srole="(?:alert)?dialog"/u;
const headingPattern = /<h[1-6]\b[^>]*>\s*\{\s*\w+\.text\.(?<key>\w+)\s*\}/gu;
const QUESTION_MARK = '?';
const titleAttributePattern =
  /<\w*Dialog\b[^>]*?\b(?:heading|title)=\{\s*\w+\.text\.(?<key>\w+)\s*\}/gu;
const titleKeyPattern = /(?:dialog|modal)\w*(?:heading|title)$/iu;

export function dialogTitleProblems(sourceTexts: ReadonlyArray<SourceText>): ReadonlyArray<string> {
  const copyFile = sourceTexts.find(({ filePath }) => isCopyFile(filePath));
  if (copyFile == null) {
    return [];
  }
  const questionKeys = new Set(questionTextKeys(copyFile));
  const titleKeys = new Set([...questionKeys].filter((key) => titleKeyPattern.test(key)));
  for (const { filePath, text } of sourceTexts) {
    if (!isMarkupFile(filePath)) {
      continue;
    }
    const titles = [
      [...dialogContent(text).matchAll(headingPattern)],
      [...text.matchAll(titleAttributePattern)],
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
      dialogNamePattern.test(tag.name) || dialogRolePattern.test(tag.text)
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

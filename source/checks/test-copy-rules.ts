import typescript from 'typescript';
import type { SourceText } from '#source/checks/files';
import { isCopyFile, isScriptFile, isTestFile } from '#source/checks/file-kinds';
import { descendants, parsedSource } from '#source/checks/syntax-tree';
import { configuration } from '#source/configuration';

const WORD_GAP_PATTERN = /\p{L}\s+\p{L}/u;

export function testCopyProblems(sourceTexts: ReadonlyArray<SourceText>): ReadonlyArray<string> {
  const copyTexts = sentencesOfCopy(sourceTexts);
  const problems: string[] = [];
  for (const { filePath, text } of sourceTexts) {
    if (copyTexts.size === 0 || !isScriptFile(filePath) || !isTestFile(filePath)) {
      continue;
    }
    for (const literal of new Set(literalTexts(filePath, text))) {
      if (!copyTexts.has(literal)) {
        continue;
      }
      problems.push(
        `${filePath} writes "${literal}" out, read it from ${configuration().copyFile}`,
      );
    }
  }
  return problems;
}

function sentencesOfCopy(sourceTexts: ReadonlyArray<SourceText>): ReadonlySet<string> {
  const copyTexts = new Set<string>();
  for (const { filePath, text } of sourceTexts) {
    if (!isCopyFile(filePath)) {
      continue;
    }
    for (const copyText of literalTexts(filePath, text)) {
      if (!WORD_GAP_PATTERN.test(copyText)) {
        continue;
      }
      copyTexts.add(copyText);
    }
  }
  return copyTexts;
}

function literalTexts(filePath: string, text: string): ReadonlyArray<string> {
  return descendants(parsedSource(filePath, text)).flatMap((node) =>
    typescript.isStringLiteralLike(node) ? [node.text] : [],
  );
}

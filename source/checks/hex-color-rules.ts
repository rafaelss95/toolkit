import typescript from 'typescript';
import type { SourceText } from '#source/checks/files';
import type { Configuration } from '#source/configuration';
import { isAstroFile, isTypeScriptSourceFile, relativePath } from '#source/checks/file-kinds';
import { descendants, parsedSource, scriptTexts } from '#source/checks/syntax-tree';
import { configuration } from '#source/configuration';

const allowedHexLinePatterns = [/name="theme-color"/u, /type="color"/u] as const;
const checkedRootNames = new Set<string>(['source', 'src']);
const HEX_COLOR_PATTERN = /#[0-9a-f]{3,8}\b/iu;

export function hexColorProblems(
  root: string,
  sourceTexts: ReadonlyArray<SourceText>,
  { hexColorIgnoredFolders }: Configuration = configuration(),
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const { filePath, text } of sourceTexts) {
    const path = relativePath(root, filePath);
    if (
      !isHexCheckedFile(path) ||
      hexColorIgnoredFolders.some((folder) => path.startsWith(folder))
    ) {
      continue;
    }
    for (const [lineIndex, line] of withoutPrivateNames(path, text).split('\n').entries()) {
      if (!HEX_COLOR_PATTERN.test(line) || isAllowedHexLine(path, line)) {
        continue;
      }
      problems.push(
        `${path}:${String(lineIndex + 1)} must not use a hex color literal, define a CSS custom property and read it with var()`,
      );
    }
  }
  return problems;
}

function isAllowedHexLine(path: string, line: string): boolean {
  return isAstroFile(path) && allowedHexLinePatterns.some((pattern) => pattern.test(line));
}

function isHexCheckedFile(path: string): boolean {
  const [rootName = ''] = path.split('/');
  if (!checkedRootNames.has(rootName)) {
    return false;
  }
  return isTypeScriptSourceFile(path) || isAstroFile(path);
}

function withoutPrivateNames(path: string, text: string): string {
  const parts: string[] = [];
  let start = 0;
  for (const section of scriptTexts(path, text)) {
    const source = parsedSource(path, section.text, section.kind);
    for (const node of descendants(source)) {
      if (!typescript.isPrivateIdentifier(node)) {
        continue;
      }
      parts.push(text.slice(start, section.start + node.getStart(source)));
      start = section.start + node.end;
    }
  }
  parts.push(text.slice(start));
  return parts.join('');
}

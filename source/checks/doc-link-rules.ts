import type { SourceText } from '#source/checks/files';
import { isMarkdownFile, relativePath } from '#source/checks/file-kinds';

const CHARACTER_PATTERN = /[^\n]/gu;
const CODE_BLOCK_PATTERN = /^```.*?^```/gmsu;
const CODE_PATTERN = /^```.*?^```|`[^`\n]*`|<!--.*?-->/gmsu;
const HEADING_LINK_PATTERN = /\[([^\]]*)\]\([^)]*\)/gu;
const HEADING_PATTERN = /^#{1,6} (.+)$/gmu;
const HIDDEN_CHARACTER_PATTERN = /[^\p{L}\p{M}\p{N}\p{Pc} -]/gu;
const LINK_PATTERN = /\]\(([^\s()]+)\)/gu;
const REPOSITORY_ADDRESS = 'https://repository.invalid/';
const TRAILING_SLASH_PATTERN = /\/$/u;

export function docLinkProblems(
  root: string,
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlyArray<string> {
  const docs = sourceTexts.filter(({ filePath }) => isMarkdownFile(filePath));
  const addresses = repositoryAddresses(root, sourceTexts);
  const anchors = new Map<string, ReadonlySet<string>>(
    docs.map(({ filePath, text }) => [
      new URL(relativePath(root, filePath), REPOSITORY_ADDRESS).pathname,
      headingAnchors(text),
    ]),
  );
  const problems: string[] = [];
  for (const { filePath, text } of docs) {
    const path = relativePath(root, filePath);
    for (const { lineNumber, link } of docLinks(text)) {
      const { hash, origin, pathname } = new URL(link, new URL(path, REPOSITORY_ADDRESS));
      if (origin !== new URL(REPOSITORY_ADDRESS).origin) {
        continue;
      }
      const place = `${path}:${String(lineNumber)}`;
      if (!addresses.has(pathname.replace(TRAILING_SLASH_PATTERN, ''))) {
        problems.push(`${place} links to ${link}, and the repository has no such file`);
        continue;
      }
      if (hash.length > 0 && anchors.get(pathname)?.has(decodeURIComponent(hash)) === false) {
        problems.push(`${place} links to ${link}, and that file has no such title`);
      }
    }
  }
  return problems;
}

function docLinks(text: string): ReadonlyArray<DocLink> {
  const links: DocLink[] = [];
  const withoutCode = text.replaceAll(CODE_PATTERN, (code) =>
    code.replaceAll(CHARACTER_PATTERN, 'x'),
  );
  for (const [index, line] of withoutCode.split('\n').entries()) {
    for (const [, link = ''] of line.matchAll(LINK_PATTERN)) {
      links.push({ lineNumber: index + 1, link });
    }
  }
  return links;
}

function headingAnchors(text: string): ReadonlySet<string> {
  const anchors = new Set<string>();
  const useCounts = new Map<string, number>();
  for (const [, heading = ''] of text
    .replaceAll(CODE_BLOCK_PATTERN, '')
    .matchAll(HEADING_PATTERN)) {
    const name = heading
      .replaceAll(HEADING_LINK_PATTERN, '$1')
      .trim()
      .toLowerCase()
      .replaceAll(HIDDEN_CHARACTER_PATTERN, '')
      .replaceAll(' ', '-');
    const useCount = useCounts.get(name) ?? 0;
    useCounts.set(name, useCount + 1);
    anchors.add(useCount === 0 ? `#${name}` : `#${name}-${String(useCount)}`);
  }
  return anchors;
}

function repositoryAddresses(
  root: string,
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlySet<string> {
  const addresses = new Set<string>(['']);
  for (const { filePath } of sourceTexts) {
    const parts = new URL(relativePath(root, filePath), REPOSITORY_ADDRESS).pathname.split('/');
    for (const index of parts.keys()) {
      addresses.add(parts.slice(0, index + 1).join('/'));
    }
  }
  return addresses;
}

type DocLink = { lineNumber: number; link: string };

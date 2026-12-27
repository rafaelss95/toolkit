import type { SourceText } from '#source/checks/files';
import { isMarkdownFile, relativePath } from '#source/checks/file-kinds';
import { withoutCodeBlocks } from '#source/checks/markdown-code';

const CHARACTER_PATTERN = /[^\n]/gu;
const CODE_PATTERN = /`[^`\n]*`|<!--.*?-->/gsu;
const HEADING_LINK_PATTERN = /\[([^\]]*)\]\([^)]*\)/gu;
const HEADING_PATTERN = /^#{1,6} (.+)$/gmu;
const HIDDEN_CHARACTER_PATTERN = /[^\p{L}\p{M}\p{N}\p{Pc} -]/gu;
const LINK_PATTERN = /(?:\]\(|^ {0,3}\[(?!\^)[^\]]+\]:)\s*(?:<([^<>]+)>|([^\s()<>]+))(?=[\s)]|$)/gu;
const REPOSITORY_ORIGIN = 'https://repository.invalid';
const REPOSITORY_ADDRESS = `${REPOSITORY_ORIGIN}/`;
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
      titleAnchors(text),
    ]),
  );
  const problems: string[] = [];
  for (const { filePath, text } of docs) {
    const path = relativePath(root, filePath);
    for (const { lineNumber, link } of docLinks(text)) {
      const place = `${path}:${String(lineNumber)} links to ${link}`;
      const url = URL.parse(link, new URL(path, REPOSITORY_ADDRESS));
      if (url == null) {
        problems.push(`${place}, which is no address`);
        continue;
      }
      const address = url.pathname.replace(TRAILING_SLASH_PATTERN, '');
      if (url.origin !== REPOSITORY_ORIGIN) {
        continue;
      }
      if (!addresses.has(address)) {
        problems.push(`${place}, and the repository has no such file`);
        continue;
      }
      if (url.hash.length > 0 && anchors.get(address)?.has(url.hash) === false) {
        problems.push(`${place}, and that file has no such title`);
      }
    }
  }
  return problems;
}

function docLinks(text: string): ReadonlyArray<DocLink> {
  const links: DocLink[] = [];
  const withoutCode = withoutCodeBlocks(text).replaceAll(CODE_PATTERN, (code) =>
    code.replaceAll(CHARACTER_PATTERN, 'x'),
  );
  for (const [index, line] of withoutCode.split('\n').entries()) {
    for (const [, enclosedLink, plainLink] of line.matchAll(LINK_PATTERN)) {
      links.push({ lineNumber: index + 1, link: enclosedLink ?? plainLink ?? '' });
    }
  }
  return links;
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

function titleAnchors(text: string): ReadonlySet<string> {
  const anchors = new Set<string>();
  for (const [, title = ''] of withoutCodeBlocks(text).matchAll(HEADING_PATTERN)) {
    const name = title
      .replaceAll(HEADING_LINK_PATTERN, '$1')
      .trim()
      .toLowerCase()
      .replaceAll(HIDDEN_CHARACTER_PATTERN, '')
      .replaceAll(' ', '-');
    let anchor = titleAnchor(name);
    for (let useCount = 1; anchors.has(anchor); useCount += 1) {
      anchor = titleAnchor(`${name}-${String(useCount)}`);
    }
    anchors.add(anchor);
  }
  return anchors;
}

function titleAnchor(name: string): string {
  return new URL(`#${name}`, REPOSITORY_ADDRESS).hash;
}

type DocLink = { lineNumber: number; link: string };

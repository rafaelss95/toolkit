import { isMarkupFile } from '#source/checks/file-kinds';

const externalPrefixes = ['http://', 'https://', 'mailto:', 'tel:'] as const;
const PAGE_ANCHOR_PATTERN = /^\/(?:[a-z0-9-]+\/)*#[a-z][a-z0-9-]*$/u;
const HREF_PATTERN = /\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|\{[^}]*\})/iu;
const SKIP_LINK_TARGET = '#content';

export function hrefProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isMarkupFile(filePath)) {
    return [];
  }
  const problems: string[] = [];
  for (const [, attributes = ''] of text.matchAll(/<a\b([^>]*?)>/giu)) {
    const href = literalHref(attributes);
    if (href == null || externalPrefixes.some((prefix) => href.startsWith(prefix))) {
      continue;
    }
    if (PAGE_ANCHOR_PATTERN.test(href)) {
      continue;
    }
    if (href.includes('#')) {
      if (href !== SKIP_LINK_TARGET || !attributes.includes('skip-link')) {
        problems.push(`${filePath} uses a hash href`);
      }
      continue;
    }
    if (!href.startsWith('/')) {
      problems.push(`${filePath} uses a relative href`);
    }
  }
  return problems;
}

function literalHref(attributes: string): string | null {
  const match = HREF_PATTERN.exec(` ${attributes}`);
  if (match == null) {
    return null;
  }
  const [, doubleQuoted, singleQuoted] = match;
  return doubleQuoted ?? singleQuoted ?? null;
}

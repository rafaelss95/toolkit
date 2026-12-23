import { isMarkupFile } from '#source/checks/file-kinds';

const LINK_PATTERN = /<a\b([^>]*?)>/giu;
const externalPrefixes = ['http://', 'https://', 'mailto:', 'tel:'] as const;
const PAGE_ANCHOR_PATTERN = /^\/(?:[a-z0-9-]+\/)*#[a-z][a-z0-9-]*$/u;
const HREF_PATTERN = /\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|\{[^}]*\})/iu;
const SKIP_LINK_TARGET = '#content';

export function hrefProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isMarkupFile(filePath)) {
    return [];
  }
  const problems: string[] = [];
  for (const [, attributes = ''] of text.matchAll(LINK_PATTERN)) {
    const problem = hrefProblem(attributes);
    if (problem == null) {
      continue;
    }
    problems.push(`${filePath} uses a ${problem} href`);
  }
  return problems;
}

function hrefProblem(attributes: string): string | null {
  const href = literalHref(attributes);
  const isFree =
    href == null ||
    externalPrefixes.some((prefix) => href.startsWith(prefix)) ||
    PAGE_ANCHOR_PATTERN.test(href);
  if (isFree) {
    return null;
  }
  if (href.includes('#')) {
    return href === SKIP_LINK_TARGET && attributes.includes('skip-link') ? null : 'hash';
  }
  return href.startsWith('/') ? null : 'relative';
}

function literalHref(attributes: string): string | null {
  const match = HREF_PATTERN.exec(` ${attributes}`);
  if (match == null) {
    return null;
  }
  const [, doubleQuoted, singleQuoted] = match;
  return doubleQuoted ?? singleQuoted ?? null;
}

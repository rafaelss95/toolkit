import type { Page } from '@playwright/test';

const IDENTIFIER_PATTERN =
  /\sid\s*=\s*(?:"(?<quoted>[^"]*)"|'(?<single>[^']*)'|(?<bare>[^\s"'=<>`]+))/giu;

export async function brokenLinkProblems(page: Page): Promise<ReadonlyArray<string>> {
  const links = await page.evaluate(siteLinks);
  const texts = new Map<string, string | null>();
  const problems: string[] = [];
  for (const { address, name, target: encodedTarget } of links) {
    const target = decodedText(encodedTarget);
    if (!texts.has(address)) {
      const response = await page.request.get(address);
      texts.set(address, response.ok() ? await response.text() : null);
    }
    const text = texts.get(address) ?? null;
    const { pathname } = new URL(address);
    if (text == null) {
      problems.push(`the link "${name}" leads to ${pathname}, which does not exist`);
    } else if (!hasTarget(text, target)) {
      problems.push(`the link "${name}" leads to #${target} of ${pathname}, which has no such id`);
    }
  }
  return problems;
}

function decodedText(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}

function hasTarget(text: string, target: string): boolean {
  if (target.length === 0) {
    return true;
  }
  for (const { groups } of text.matchAll(IDENTIFIER_PATTERN)) {
    if ((groups?.quoted ?? groups?.single ?? groups?.bare) === target) {
      return true;
    }
  }
  return false;
}

function siteLinks(): ReadonlyArray<SiteLink> {
  const links = new Map<string, SiteLink>();
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    if (link.origin !== location.origin) {
      continue;
    }
    const name = (link.ariaLabel ?? link.textContent ?? '').replaceAll(/\s+/gu, ' ').trim();
    links.set(link.href, {
      address: `${link.origin}${link.pathname}${link.search}`,
      name,
      target: link.hash.slice(1),
    });
  }
  return [...links.values()];
}

type SiteLink = { address: string; name: string; target: string };

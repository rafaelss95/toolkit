import type { Page } from '@playwright/test';

export async function brokenLinkProblems(page: Page): Promise<ReadonlyArray<string>> {
  const links = await page.evaluate(siteLinks);
  const texts = new Map<string, string | null>();
  const problems: string[] = [];
  for (const { address, name, target } of links) {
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

function hasTarget(text: string, target: string): boolean {
  return (
    target.length === 0 ||
    ['"', "'", ''].some((quote) =>
      [' ', '>'].some((end) => text.includes(` id=${quote}${target}${quote}${end}`)),
    )
  );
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
      target: decodeURIComponent(link.hash.slice(1)),
    });
  }
  return [...links.values()];
}

type SiteLink = { address: string; name: string; target: string };

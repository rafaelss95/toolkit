import type { Page } from '@playwright/test';

export async function footerLinkProblems(page: Page): Promise<ReadonlyArray<string>> {
  const lists = await page.evaluate(footerLists);
  return lists.map(
    ({ expected, shown }) =>
      `the footer lists ${shown}, put the link to the home page first and the others in alphabetical order: ${expected}`,
  );
}

function footerLists(): ReadonlyArray<UnsortedList> {
  const listSelector = 'footer ol, footer ul, footer nav:not(:has(ol, ul))';
  const minimumLinkCount = 2;
  const { lang: language } = document.documentElement;
  const lists: UnsortedList[] = [];
  for (const list of document.querySelectorAll(listSelector)) {
    const ownLinks = [...list.querySelectorAll<HTMLAnchorElement>('a[href]')].filter(
      (link) => link.closest(listSelector) === list,
    );
    const links = ownLinks.map((link) => ({
      isHome: link.origin === location.origin && link.pathname === '/' && link.hash.length === 0,
      name: (link.textContent ?? '').trim().replaceAll(/\s+/gu, ' '),
    }));
    const sorted = links.toSorted((one, other) =>
      one.isHome === other.isHome
        ? one.name.localeCompare(other.name, language.length === 0 ? 'en' : language)
        : Number(other.isHome) - Number(one.isHome),
    );
    const expected = sorted.map(({ name }) => name).join(', ');
    const shown = links.map(({ name }) => name).join(', ');
    if (links.length < minimumLinkCount || expected === shown) {
      continue;
    }
    lists.push({ expected, shown });
  }
  return lists;
}

type UnsortedList = { expected: string; shown: string };

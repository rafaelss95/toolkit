import type { Page } from '@playwright/test';
import { PageTheme } from '#source/pages/page-browser';
import { settle } from '#source/pages/page-scroll';

export const TOGGLE_SELECTOR = '[data-part="theme-toggle"]';
const oppositeThemes = {
  [PageTheme.DARK]: PageTheme.LIGHT,
  [PageTheme.LIGHT]: PageTheme.DARK,
} as const satisfies Record<PageTheme, PageTheme>;

export async function themeProblems(page: Page): Promise<ReadonlyArray<string>> {
  const toggle = page.locator(TOGGLE_SELECTOR).first();
  if ((await toggle.count()) === 0) {
    return [];
  }
  const looks = {
    [PageTheme.DARK]: await firstVisit(page, PageTheme.DARK),
    [PageTheme.LIGHT]: await firstVisit(page, PageTheme.LIGHT),
  } satisfies Record<PageTheme, string>;
  if (looks[PageTheme.DARK] === looks[PageTheme.LIGHT]) {
    return ['shows the same colors on a first visit, whatever the theme of the device'];
  }
  const problems: string[] = [];
  for (const deviceTheme of Object.values(PageTheme)) {
    const chosenTheme = oppositeThemes[deviceTheme];
    await firstVisit(page, deviceTheme);
    await toggle.evaluate((button: HTMLElement) => {
      button.click();
    });
    await settle(page);
    if ((await page.evaluate(readColors)) !== looks[chosenTheme]) {
      problems.push(`does not switch to the ${chosenTheme} theme with its button`);
      continue;
    }
    await page.reload();
    await settle(page);
    if ((await page.evaluate(readColors)) === looks[chosenTheme]) {
      continue;
    }
    problems.push(`forgets the ${chosenTheme} theme a visitor chose when the page loads again`);
  }
  return problems;
}

async function firstVisit(page: Page, deviceTheme: PageTheme): Promise<string> {
  await page.evaluate(() => {
    localStorage.clear();
  });
  await page.emulateMedia({ colorScheme: deviceTheme });
  await page.reload();
  await settle(page);
  return page.evaluate(readColors);
}

function readColors(): string {
  const colors: string[] = [];
  let element: Element | null = document.querySelector('main') ?? document.body;
  while (element != null) {
    const { backgroundColor, color } = getComputedStyle(element);
    colors.push(backgroundColor, color);
    element = element.parentElement;
  }
  return colors.join(' ');
}

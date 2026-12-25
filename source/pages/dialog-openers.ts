import type { Page } from '@playwright/test';
import { dialogSelectors, openTarget, reload, targetTrigger } from '#source/pages/dialog-triggers';
import { withoutLeaving } from '#source/pages/page-visit';

const MAXIMUM_TRIGGER_COUNT = 100;
const menuPopups = new Set<string>(['menu', 'true']);
const menuSelectors = { menu: '[role="menu"]', menuItem: '[role="menuitem"]' } as const;
const TRAILING_MARK_PATTERN = /(?:\.{3}|…|:)$/u;

export async function dialogOpenerProblems(page: Page): Promise<ReadonlyArray<string>> {
  const address = page.url();
  const problems: string[] = [];
  await withoutLeaving(page, async () => {
    for (let index = 0; index < MAXIMUM_TRIGGER_COUNT; index += 1) {
      const popup = await page.evaluate(targetTrigger, { index, trigger: dialogSelectors.trigger });
      if (popup == null) {
        break;
      }
      if (popup !== 'dialog' && !menuPopups.has(popup)) {
        continue;
      }
      problems.push(
        ...(popup === 'dialog'
          ? await openedProblems(page)
          : await menuProblems(page, index, address)),
      );
      await reload(page, address);
    }
  });
  return [...new Set(problems)];
}

function comparable(title: string): string {
  return title.toLowerCase().replace(TRAILING_MARK_PATTERN, '').trim();
}

async function menuProblems(
  page: Page,
  index: number,
  address: string,
): Promise<ReadonlyArray<string>> {
  await openTarget(page);
  const itemCount = await page.evaluate(targetMenuItem, { ...menuSelectors, index: -1 });
  const problems: string[] = [];
  for (let itemIndex = 0; itemIndex < itemCount; itemIndex += 1) {
    await reload(page, address);
    await page.evaluate(targetTrigger, { index, trigger: dialogSelectors.trigger });
    await openTarget(page);
    const currentCount = await page.evaluate(targetMenuItem, {
      ...menuSelectors,
      index: itemIndex,
    });
    if (itemIndex >= currentCount) {
      continue;
    }
    problems.push(...(await openedProblems(page)));
  }
  return problems;
}

async function openedProblems(page: Page): Promise<ReadonlyArray<string>> {
  const firstText = await page.evaluate(firstTargetText);
  const name = await openTarget(page);
  const title = await page.evaluate(openedDialogTitle, dialogSelectors.dialog);
  if (title == null || name == null || name.length === 0) {
    return [];
  }
  const isNamed =
    firstText == null
      ? `${comparable(title)} `.startsWith(`${comparable(name)} `)
      : [name, firstText].some((text) => comparable(text) === comparable(title));
  return isNamed ? [] : [`"${name}" opens the dialog "${title}", give both the same title`];
}

function firstTargetText(): string | null {
  const target = document.querySelector('[data-toolkit-target]');
  const walker = document.createTreeWalker(target ?? document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode() != null) {
    const { parentElement, textContent } = walker.currentNode;
    const text = (textContent ?? '').replaceAll(/\s+/gu, ' ').trim();
    if (text.length > 0 && parentElement?.checkVisibility({ visibilityProperty: true }) === true) {
      return text;
    }
  }
  return null;
}

function openedDialogTitle(selector: string): string | null {
  for (const dialog of document.querySelectorAll<HTMLElement>(selector)) {
    if (
      dialog.dataset.toolkitBefore != null ||
      !dialog.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ) {
      continue;
    }
    const labels = (dialog.getAttribute('aria-labelledby') ?? '')
      .split(/\s+/u)
      .map((name) =>
        name.length === 0 ? '' : document.querySelector(`[id="${CSS.escape(name)}"]`)?.textContent,
      )
      .join(' ');
    const heading = dialog.querySelector('h1, h2, h3, h4, h5, h6')?.textContent ?? dialog.ariaLabel;
    const title = (labels.trim().length > 0 ? labels : (heading ?? ''))
      .replaceAll(/\s+/gu, ' ')
      .trim();
    return title.length > 0 ? title : null;
  }
  return null;
}

function targetMenuItem({ index, menu, menuItem }: MenuSearch): number {
  const items: HTMLElement[] = [];
  for (const list of document.querySelectorAll<HTMLElement>(menu)) {
    if (
      list.dataset.toolkitBefore != null ||
      !list.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ) {
      continue;
    }
    for (const item of list.querySelectorAll<HTMLElement>(menuItem)) {
      if (!item.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
        continue;
      }
      items.push(item);
    }
  }
  const item = items[index];
  if (item != null) {
    item.dataset.toolkitTarget = '';
  }
  return items.length;
}

type MenuSearch = { index: number; menu: string; menuItem: string };

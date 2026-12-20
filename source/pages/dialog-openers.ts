import type { Page, Route } from '@playwright/test';
import { settle } from '#source/pages/page-scroll';

const MAXIMUM_TRIGGER_COUNT = 100;
const selectors = {
  dialog: 'dialog[open], [role="dialog"], [role="alertdialog"]',
  menuItem: '[role="menuitem"]',
  trigger: '[aria-haspopup]:not([aria-haspopup="false"])',
} as const;
const trailingMarkPattern = /(?:\.{3}|…|:)$/u;

export async function dialogOpenerProblems(page: Page): Promise<ReadonlyArray<string>> {
  const address = page.url();
  page.context().on('page', (popup) => {
    void popup.close();
  });
  const stayOnPage = (route: Route): Promise<void> =>
    route.request().isNavigationRequest() && route.request().url() !== address
      ? route.abort('aborted')
      : route.fallback();
  await page.route('**/*', stayOnPage);
  const problems: string[] = [];
  for (let index = 0; index < MAXIMUM_TRIGGER_COUNT; index += 1) {
    await page.evaluate(markOpenDialogs, selectors.dialog);
    const trigger = await page.evaluate(pressTrigger, { index, selectors });
    if (trigger == null) {
      break;
    }
    await settle(page);
    problems.push(
      ...(trigger.popup === 'dialog'
        ? await titleProblems(page, trigger.name, address)
        : await menuProblems(page, index, address)),
    );
  }
  await page.unroute('**/*', stayOnPage);
  return [...new Set(problems)];
}

function closeDialogs(selector: string): boolean {
  for (const dialog of document.querySelectorAll('dialog[open]')) {
    if (!(dialog instanceof HTMLDialogElement)) {
      continue;
    }
    dialog.close();
  }
  return ![...document.querySelectorAll<HTMLElement>(selector)].some(
    (dialog) =>
      dialog.dataset.toolkitBefore == null &&
      dialog.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
  );
}

function comparable(title: string): string {
  return title.toLowerCase().replace(trailingMarkPattern, '').trim();
}

async function menuProblems(
  page: Page,
  index: number,
  address: string,
): Promise<ReadonlyArray<string>> {
  const itemCount = await page.evaluate(visibleCount, selectors.menuItem);
  await restore(page, address);
  const problems: string[] = [];
  for (let itemIndex = 0; itemIndex < itemCount; itemIndex += 1) {
    await page.evaluate(pressTrigger, { index, selectors });
    await settle(page);
    await page.evaluate(markOpenDialogs, selectors.dialog);
    const name = await page.evaluate(pressMenuItem, { index: itemIndex, selectors });
    if (name == null) {
      continue;
    }
    await settle(page);
    problems.push(...(await titleProblems(page, name, address)));
  }
  return problems;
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

function markOpenDialogs(selector: string): void {
  for (const element of document.querySelectorAll<HTMLElement>(selector)) {
    delete element.dataset.toolkitBefore;
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
      continue;
    }
    element.dataset.toolkitBefore = '';
  }
}

function pressMenuItem({ index, selectors: { menuItem } }: Press): string | null {
  const items = [...document.querySelectorAll<HTMLElement>(menuItem)].filter((item) =>
    item.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
  );
  const item = items[index];
  if (item == null) {
    return null;
  }
  item.click();
  return (item.textContent ?? '').replaceAll(/\s+/gu, ' ').trim();
}

function pressTrigger({ index, selectors: { trigger } }: Press): PressedTrigger | null {
  const triggers = document.querySelectorAll<HTMLElement>(trigger);
  if (index >= triggers.length) {
    return null;
  }
  const control = triggers[index];
  const isPressable =
    control?.checkVisibility({ opacityProperty: true, visibilityProperty: true }) === true &&
    !control.matches(':disabled, [aria-disabled="true"]');
  if (isPressable) {
    control.click();
  }
  return {
    name: (control?.textContent ?? '').replaceAll(/\s+/gu, ' ').trim(),
    popup: isPressable ? (control.getAttribute('aria-haspopup') ?? '') : 'none',
  };
}

async function restore(page: Page, address: string): Promise<void> {
  await page.keyboard.press('Escape');
  if (await page.evaluate(closeDialogs, selectors.dialog)) {
    return;
  }
  await page.goto(address, { waitUntil: 'load' });
  await settle(page);
}

async function titleProblems(
  page: Page,
  name: string,
  address: string,
): Promise<ReadonlyArray<string>> {
  const title = await page.evaluate(openedDialogTitle, selectors.dialog);
  await restore(page, address);
  if (title == null || name.length === 0 || comparable(title) === comparable(name)) {
    return [];
  }
  return [`"${name}" opens the dialog "${title}", give both the same title`];
}

function visibleCount(selector: string): number {
  return [...document.querySelectorAll(selector)].filter((element) =>
    element.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
  ).length;
}

type Press = { index: number; selectors: typeof selectors };

type PressedTrigger = { name: string; popup: string };

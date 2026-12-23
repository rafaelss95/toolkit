import type { Page, Route } from '@playwright/test';
import { settle } from '#source/pages/page-scroll';

const MAXIMUM_TRIGGER_COUNT = 100;
const menuPopups = new Set<string>(['menu', 'true']);
const selectors = {
  dialog: 'dialog[open], [role="dialog"], [role="alertdialog"]',
  menu: '[role="menu"]',
  menuItem: '[role="menuitem"]',
  open: 'dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"]',
  trigger: '[aria-haspopup]:not([aria-haspopup="false"])',
} as const;
const TRAILING_MARK_PATTERN = /(?:\.{3}|…|:)$/u;

export async function dialogOpenerProblems(page: Page): Promise<ReadonlyArray<string>> {
  const address = page.url();
  page.context().on('page', (popup) => {
    void popup.close();
  });
  const stayOnPage = (route: Route): Promise<void> =>
    route.request().isNavigationRequest() &&
    withoutHash(route.request().url()) !== withoutHash(address)
      ? route.abort('aborted')
      : route.fallback();
  await page.route('**/*', stayOnPage);
  const problems: string[] = [];
  for (let index = 0; index < MAXIMUM_TRIGGER_COUNT; index += 1) {
    const popup = await page.evaluate(targetTrigger, { index, selectors });
    if (popup == null) {
      break;
    }
    if (popup !== 'dialog' && !menuPopups.has(popup)) {
      continue;
    }
    const name = await page.evaluate(pressTarget, selectors.open);
    await settle(page);
    problems.push(
      ...(popup === 'dialog'
        ? titleProblems(name, await page.evaluate(openedDialogTitle, selectors.dialog))
        : await menuProblems(page, index, address)),
    );
    await reload(page, address);
  }
  await page.unroute('**/*', stayOnPage);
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
  const itemCount = await page.evaluate(targetMenuItem, { index: -1, selectors });
  const problems: string[] = [];
  for (let itemIndex = 0; itemIndex < itemCount; itemIndex += 1) {
    await reload(page, address);
    await page.evaluate(targetTrigger, { index, selectors });
    await page.evaluate(pressTarget, selectors.open);
    await settle(page);
    if (itemIndex >= (await page.evaluate(targetMenuItem, { index: itemIndex, selectors }))) {
      continue;
    }
    const name = await page.evaluate(pressTarget, selectors.open);
    await settle(page);
    problems.push(...titleProblems(name, await page.evaluate(openedDialogTitle, selectors.dialog)));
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

function pressTarget(openSelector: string): string | null {
  for (const element of document.querySelectorAll<HTMLElement>(openSelector)) {
    delete element.dataset.toolkitBefore;
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
      continue;
    }
    element.dataset.toolkitBefore = '';
  }
  const target = document.querySelector<HTMLElement>('[data-toolkit-target]');
  if (target == null) {
    return null;
  }
  delete target.dataset.toolkitTarget;
  const name = (target.ariaLabel ?? target.textContent ?? '').replaceAll(/\s+/gu, ' ').trim();
  target.click();
  return name;
}

async function reload(page: Page, address: string): Promise<void> {
  await page.goto(address, { waitUntil: 'load' });
  await settle(page);
}

function targetMenuItem({ index, selectors: { menu, menuItem } }: Target): number {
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

function targetTrigger({ index, selectors: { trigger } }: Target): string | null {
  const control = document.querySelectorAll<HTMLElement>(trigger)[index];
  if (control == null) {
    return null;
  }
  const isPressable =
    control.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
    !control.matches(':disabled, [aria-disabled="true"]');
  if (!isPressable) {
    return 'none';
  }
  control.dataset.toolkitTarget = '';
  return control.getAttribute('aria-haspopup') ?? 'none';
}

function titleProblems(name: string | null, title: string | null): ReadonlyArray<string> {
  if (
    title == null ||
    name == null ||
    name.length === 0 ||
    comparable(title) === comparable(name)
  ) {
    return [];
  }
  return [`"${name}" opens the dialog "${title}", give both the same title`];
}

function withoutHash(address: string): string {
  const url = new URL(address);
  url.hash = '';
  return url.href;
}

type Target = { index: number; selectors: typeof selectors };

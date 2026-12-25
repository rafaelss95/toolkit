import type { Page } from '@playwright/test';
import { settle } from '#source/pages/page-scroll';

export const dialogSelectors = {
  dialog: 'dialog[open], [role="dialog"], [role="alertdialog"]',
  open: 'dialog[open], [role="dialog"], [role="alertdialog"], [role="menu"]',
  trigger: '[aria-haspopup]:not([aria-haspopup="false"])',
} as const;

export async function openTarget(page: Page): Promise<string | null> {
  const name = await page.evaluate(noteTarget, dialogSelectors.open);
  await page.evaluate(pressTarget);
  await settle(page);
  return name;
}

export async function reload(page: Page, address: string): Promise<void> {
  await page.goto(address, { waitUntil: 'load' });
  await settle(page);
}

export function noteTarget(openSelector: string): string | null {
  for (const element of document.querySelectorAll<HTMLElement>(openSelector)) {
    delete element.dataset.toolkitBefore;
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
      continue;
    }
    element.dataset.toolkitBefore = '';
  }
  const target = document.querySelector<HTMLElement>('[data-toolkit-target]');
  return target == null
    ? null
    : (target.ariaLabel ?? target.textContent ?? '').replaceAll(/\s+/gu, ' ').trim();
}

export function pressTarget(): void {
  const target = document.querySelector<HTMLElement>('[data-toolkit-target]');
  if (target == null) {
    return;
  }
  delete target.dataset.toolkitTarget;
  target.click();
}

export function targetTrigger({ index, trigger }: TriggerSearch): string | null {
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

type TriggerSearch = { index: number; trigger: string };

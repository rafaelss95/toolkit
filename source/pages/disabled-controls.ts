import type { Page } from '@playwright/test';

export async function disabledControlProblems(page: Page): Promise<ReadonlyArray<string>> {
  const names = await page.evaluate(controlsWithoutCursor);
  return names.map((name) => `${name} is disabled, give it cursor: not-allowed`);
}

function controlsWithoutCursor(): ReadonlyArray<string> {
  const names: string[] = [];
  for (const control of document.querySelectorAll(':disabled, [aria-disabled="true"]')) {
    if (
      !control.matches('a, button, input, select, summary, textarea, [role]') ||
      !control.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
      getComputedStyle(control).cursor === 'not-allowed'
    ) {
      continue;
    }
    const name = (control.ariaLabel ?? control.textContent ?? '').replaceAll(/\s+/gu, ' ').trim();
    names.push(`<${control.localName}> "${name}"`);
  }
  return names;
}

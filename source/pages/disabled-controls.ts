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
      !pageTools.isVisible(control) ||
      getComputedStyle(control).cursor === 'not-allowed'
    ) {
      continue;
    }
    names.push(`<${control.localName}> "${pageTools.nameOf(control)}"`);
  }
  return names;
}

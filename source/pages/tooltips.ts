import type { Page } from '@playwright/test';

export async function tooltipProblems(page: Page): Promise<ReadonlyArray<string>> {
  const names = await page.evaluate(buttonsWithoutTooltip);
  return names.map((name) => `the button "${name}" shows only an icon and has no tooltip`);
}

function buttonsWithoutTooltip(): ReadonlyArray<string> {
  const tooltipSelector = '[role="tooltip"]';
  const names = new Set<string>();
  for (const button of document.querySelectorAll<HTMLElement>('button, [role="button"]')) {
    const description = button.getAttribute('aria-describedby') ?? '';
    const hasTooltip =
      button.title.length > 0 ||
      button.dataset.tooltip != null ||
      button.hasAttribute('interestfor') ||
      button.querySelector(tooltipSelector) != null ||
      (description.length > 0 &&
        document.querySelector(`[id="${CSS.escape(description)}"]${tooltipSelector}`) != null);
    if (
      hasTooltip ||
      !button.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
      button.querySelector('img, svg') == null
    ) {
      continue;
    }
    const letters = document.createRange();
    letters.selectNodeContents(button);
    if (letters.toString().trim().length > 0) {
      continue;
    }
    names.add(button.ariaLabel ?? button.className);
  }
  return [...names];
}

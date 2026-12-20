import type { Page } from '@playwright/test';

export async function tooltipProblems(page: Page): Promise<ReadonlyArray<string>> {
  const names = await page.evaluate(buttonsWithoutTooltip);
  return names.map((name) => `the button "${name}" shows only an icon and has no tooltip`);
}

function buttonsWithoutTooltip(): ReadonlyArray<string> {
  const readerOnlyPattern = /^inset\((?:50|100)%/u;
  const tooltipSelector = '[role="tooltip"]';
  const isDescribedByTooltip = (button: Element): boolean =>
    (button.getAttribute('aria-describedby') ?? '')
      .split(/\s+/u)
      .some(
        (name) =>
          name.length > 0 &&
          document.querySelector(`[id="${CSS.escape(name)}"]${tooltipSelector}`) != null,
      );
  const isOnlyRead = (text: Node, button: Element): boolean => {
    let box = text.parentElement;
    while (box != null && box !== button) {
      const style = getComputedStyle(box);
      const clip = style.getPropertyValue('clip');
      if (box.clientWidth === 1 || clip !== 'auto' || readerOnlyPattern.test(style.clipPath)) {
        return true;
      }
      box = box.parentElement;
    }
    return text.parentElement?.checkVisibility({ visibilityProperty: true }) === false;
  };
  const names = new Set<string>();
  for (const button of document.querySelectorAll('button, [role="button"]')) {
    const texts = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
    let hasText = false;
    while (!hasText && texts.nextNode() != null) {
      const { currentNode: text } = texts;
      hasText = (text.textContent?.trim().length ?? 0) > 0 && !isOnlyRead(text, button);
    }
    if (
      hasText ||
      (!button.matches('svg') && button.querySelector('img, svg') == null) ||
      button.matches(
        '[title]:not([title=""]), [data-tooltip]:not([data-tooltip=""]), [interestfor]',
      ) ||
      button.querySelector(`${tooltipSelector}, title`) != null ||
      isDescribedByTooltip(button) ||
      !button.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ) {
      continue;
    }
    names.add(button.ariaLabel ?? button.getAttribute('class') ?? button.localName);
  }
  return [...names];
}

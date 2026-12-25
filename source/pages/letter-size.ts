import type { Page } from '@playwright/test';

export async function enlargeLetters(page: Page, ratio: number): Promise<void> {
  if (ratio === 1) {
    return;
  }
  await page.evaluate((lettersRatio) => {
    const elements = document.querySelectorAll<HTMLElement>('body, body :not(svg, svg *)');
    const sizes = Array.from(elements, (element) => getComputedStyle(element).fontSize);
    for (const [index, element] of elements.entries()) {
      const size = `calc(${sizes[index] ?? '1rem'} * ${String(lettersRatio)})`;
      element.style.setProperty('font-size', size, 'important');
    }
  }, ratio);
}

export async function reloadAtWidth(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ height: 740, width });
  await page.reload();
}

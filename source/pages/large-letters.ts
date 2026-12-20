import type { Page } from '@playwright/test';
import { enlargeLetters } from '#source/pages/letter-size';
import { settle } from '#source/pages/page-scroll';

const LARGE_LETTERS_RATIO = 2;
const TOLERANCE_IN_PIXELS = 1;
const screens = [{ width: 360 }, { width: 700 }, { width: 1440 }] as const;

export async function largeLettersProblems(page: Page): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  for (const { width } of screens) {
    await page.setViewportSize({ height: 740, width });
    await page.reload();
    await settle(page);
    await page.evaluate(partsThatLeave, TOLERANCE_IN_PIXELS);
    await enlargeLetters(page, LARGE_LETTERS_RATIO);
    await settle(page);
    for (const name of await page.evaluate(partsThatLeave, TOLERANCE_IN_PIXELS)) {
      problems.push(
        `"${name}" leaves the screen with letters twice as large at ${String(width)} pixels`,
      );
    }
  }
  return problems;
}

function partsThatLeave(toleranceInPixels: number): ReadonlyArray<string> {
  const controlSelector = 'a, button, input, select, summary, textarea';
  const nameLengthInCharacters = 40;
  const seenAttribute = 'data-toolkit-off-screen';
  const main = document.querySelector('main');
  const names = new Set<string>();
  for (const element of document.querySelectorAll<HTMLElement>('body *')) {
    const { clipPath, position } = getComputedStyle(element);
    const isFixed = position === 'fixed' || position === 'sticky';
    if (
      (!isFixed && !element.matches(controlSelector)) ||
      clipPath !== 'none' ||
      element.closest('[inert]') != null ||
      !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ) {
      continue;
    }
    let scroller = element.parentElement;
    while (
      scroller != null &&
      (scroller.scrollWidth <= scroller.clientWidth ||
        scroller.contains(main) ||
        !/auto|scroll/u.test(getComputedStyle(scroller).overflowX))
    ) {
      scroller = scroller.parentElement;
    }
    const { left, right, width } = element.getBoundingClientRect();
    const isOutside =
      left < -toleranceInPixels || right > globalThis.innerWidth + toleranceInPixels;
    const isTooFull = isFixed && element.scrollWidth > element.clientWidth + toleranceInPixels;
    if (
      scroller != null ||
      width === 0 ||
      (!isOutside && !isTooFull) ||
      !element.toggleAttribute(seenAttribute)
    ) {
      continue;
    }
    const text = element.textContent?.trim().replaceAll(/\s+/gu, ' ') ?? '';
    const name =
      text.length === 0
        ? (element.ariaLabel ?? element.getAttribute('class') ?? element.localName)
        : text;
    names.add(name.slice(0, nameLengthInCharacters));
  }
  return [...names];
}

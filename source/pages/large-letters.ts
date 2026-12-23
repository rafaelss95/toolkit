import type { Page } from '@playwright/test';
import { enlargeLetters } from '#source/pages/letter-size';
import { settle } from '#source/pages/page-scroll';

const largeLettersRatio = 2;
const allowedOverflowInPixels = 1;
const screens = [{ width: 360 }, { width: 700 }, { width: 1440 }] as const;

export async function largeLettersProblems(page: Page): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  for (const { width } of screens) {
    await page.setViewportSize({ height: 740, width });
    await page.reload();
    await settle(page);
    await page.evaluate(markLeavingParts, allowedOverflowInPixels);
    await page.evaluate(leavingNames);
    await enlargeLetters(page, largeLettersRatio);
    await settle(page);
    await page.evaluate(markLeavingParts, allowedOverflowInPixels);
    for (const name of await page.evaluate(leavingNames)) {
      problems.push(
        `"${name}" leaves the screen with letters twice as large at ${String(width)} pixels`,
      );
    }
  }
  return problems;
}

function leavingNames(): ReadonlyArray<string> {
  const nameLengthInCharacters = 40;
  const names = new Set<string>();
  for (const element of document.querySelectorAll<HTMLElement>('[data-toolkit-leaving]')) {
    delete element.dataset.toolkitLeaving;
    const text = element.textContent?.trim().replaceAll(/\s+/gu, ' ') ?? '';
    const name =
      text.length === 0
        ? (element.ariaLabel ?? element.getAttribute('class') ?? element.localName)
        : text;
    names.add(name.slice(0, nameLengthInCharacters));
  }
  return [...names];
}

function markLeavingParts(toleranceInPixels: number): void {
  const controlSelector = 'a, button, input, select, summary, textarea';
  const seenAttribute = 'data-toolkit-off-screen';
  const main = document.querySelector('main');
  const isWatched = (element: HTMLElement, isFixed: boolean): boolean => {
    const isShown =
      element.closest('[inert]') == null &&
      element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const isPart = isFixed || element.matches(controlSelector);
    return isPart && getComputedStyle(element).clipPath === 'none' && isShown;
  };
  const hasScroller = (element: HTMLElement): boolean => {
    for (
      let scroller = element.parentElement;
      scroller != null;
      scroller = scroller.parentElement
    ) {
      const isScroller =
        scroller.scrollWidth > scroller.clientWidth &&
        !scroller.contains(main) &&
        /auto|scroll/u.test(getComputedStyle(scroller).overflowX);
      if (isScroller) {
        return true;
      }
    }
    return false;
  };
  const leaves = (element: HTMLElement, isFixed: boolean): boolean => {
    const { left, right, width } = element.getBoundingClientRect();
    const isOutside =
      left < -toleranceInPixels || right > globalThis.innerWidth + toleranceInPixels;
    const isTooFull = isFixed && element.scrollWidth > element.clientWidth + toleranceInPixels;
    return width > 0 && (isOutside || isTooFull);
  };
  for (const element of document.querySelectorAll<HTMLElement>('body *')) {
    const { position } = getComputedStyle(element);
    const isFixed = position === 'fixed' || position === 'sticky';
    if (
      !isWatched(element, isFixed) ||
      hasScroller(element) ||
      !leaves(element, isFixed) ||
      !element.toggleAttribute(seenAttribute)
    ) {
      continue;
    }
    element.dataset.toolkitLeaving = '';
  }
}

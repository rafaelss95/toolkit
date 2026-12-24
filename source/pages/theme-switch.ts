import type { Page } from '@playwright/test';
import type { TextBlink } from '#source/pages/text-blinks';
import { scrollMain, SCROLLER_SELECTOR } from '#source/pages/page-scroll';
import { passEveryScreen, skipMotion } from '#source/pages/skip-motion';
import { switchBlinks } from '#source/pages/text-blinks';
import { TOGGLE_SELECTOR } from '#source/pages/theme';

const LISTED_PART_COUNT = 3;
const TEXT_LETTER_COUNT = 40;
const TOLERANCE_IN_PIXELS = 1;

export async function themeSwitchProblems(page: Page): Promise<ReadonlyArray<string>> {
  const toggle = page.locator(TOGGLE_SELECTOR).first();
  if ((await toggle.count()) === 0) {
    return [];
  }
  await passEveryScreen(page);
  await scrollToMiddle(page);
  await toggle.evaluate(markParts);
  const before = await readPlaces(page);
  const still = await readPlaces(page);
  const blinks = await switchBlinks(page, toggle);
  const after = await readPlaces(page);
  return [blinkProblems(blinks), moveProblems({ after, before, still })].flat();
}

function blinkProblems(blinks: ReadonlyArray<TextBlink>): ReadonlyArray<string> {
  const groups = Map.groupBy(blinks, ({ cause }) => cause);
  return Array.from(groups, ([cause, texts]) => {
    const names = new Set(
      texts.map(({ text }) =>
        text.length > TEXT_LETTER_COUNT ? `"${text.slice(0, TEXT_LETTER_COUNT)}..."` : `"${text}"`,
      ),
    );
    const lowest = Math.min(...texts.map(({ contrast }) => contrast));
    return `hides ${[...names].join(', ')} for a moment when the theme changes, since the contrast falls to ${lowest.toFixed(1)} during the transition of ${cause}, finish the color transitions that the theme starts`;
  });
}

function moveProblems({ after, before, still }: SwitchPlaces): ReadonlyArray<string> {
  const scrolledInPixels = after.scrollTop - before.scrollTop;
  const names: string[] = [];
  for (const [index, place] of before.parts.entries()) {
    const distance = distanceBetween(place, after.parts[index], scrolledInPixels);
    if (
      distance <= TOLERANCE_IN_PIXELS ||
      distanceBetween(place, still.parts[index], 0) > TOLERANCE_IN_PIXELS
    ) {
      continue;
    }
    names.push(`${place.name} by ${distance.toFixed(0)} pixels`);
  }
  const problems: string[] = [];
  if (names.length > 0) {
    const otherCount = names.length - LISTED_PART_COUNT;
    const others = otherCount > 0 ? ` and ${String(otherCount)} more` : '';
    problems.push(
      `moves ${names.slice(0, LISTED_PART_COUNT).join(', ')}${others} when the theme changes, give each part the same size in both themes`,
    );
  } else if (Math.abs(scrolledInPixels) > TOLERANCE_IN_PIXELS) {
    problems.push(
      `scrolls by ${Math.abs(scrolledInPixels).toFixed(0)} pixels when the theme changes, keep the place of the visitor`,
    );
  }
  return problems;
}

function distanceBetween(
  one: PartPlace,
  other: PartPlace | undefined,
  scrolledInPixels: number,
): number {
  if (other == null || !one.isVisible || !other.isVisible) {
    return 0;
  }
  const side = Math.max(Math.abs(other.left - one.left), Math.abs(other.right - one.right));
  const moves = [other.bottom - one.bottom, other.top - one.top];
  const onScreen = Math.max(...moves.map((move) => Math.abs(move)));
  const inContent = Math.max(...moves.map((move) => Math.abs(move + scrolledInPixels)));
  return Math.max(side, Math.min(onScreen, inContent));
}

function markParts(toggle: Element): void {
  const selector =
    'a[href], button, footer, h1, h2, h3, h4, header, input, main, section, select, summary, textarea';
  for (const animation of document.getAnimations()) {
    if (animation.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY) {
      continue;
    }
    animation.pause();
  }
  for (const element of document.querySelectorAll('body *')) {
    const isPart =
      element.matches(selector) || ['fixed', 'sticky'].includes(getComputedStyle(element).position);
    const isLeftOut = toggle.contains(element) || element.closest('[aria-hidden="true"]') != null;
    element.toggleAttribute('data-toolkit-part', isPart && !isLeftOut);
  }
}

async function readPlaces(page: Page): Promise<PagePlaces> {
  await skipMotion(page);
  return page.evaluate(partPlaces, SCROLLER_SELECTOR);
}

function partPlaces(scrollerSelector: string): PagePlaces {
  return {
    parts: Array.from(document.querySelectorAll('[data-toolkit-part]'), (element) => {
      const { bottom, left, right, top } = element.getBoundingClientRect();
      const className = [...element.classList].find((name) => !name.startsWith('astro-'));
      const isVisible = element.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
      });
      const name = className == null ? element.localName : `.${className}`;
      return { bottom, isVisible, left, name, right, top };
    }),
    scrollTop: document.querySelector(scrollerSelector)?.scrollTop ?? 0,
  };
}

async function scrollToMiddle(page: Page): Promise<void> {
  await page.evaluate(scrollMain, 0);
  await page.locator(SCROLLER_SELECTOR).evaluate((scroller) => {
    const sideCount = 2;
    const top = (scroller.scrollHeight - scroller.clientHeight) / sideCount;
    scroller.scrollTo({ behavior: 'instant', top });
  });
}

type PagePlaces = { parts: ReadonlyArray<PartPlace>; scrollTop: number };

type PartPlace = {
  bottom: number;
  isVisible: boolean;
  left: number;
  name: string;
  right: number;
  top: number;
};

type SwitchPlaces = { after: PagePlaces; before: PagePlaces; still: PagePlaces };

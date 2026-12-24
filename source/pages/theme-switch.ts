import type { Page } from '@playwright/test';
import type { PagePlaces } from '#source/pages/part-places';
import type { TextBlink } from '#source/pages/text-blinks';
import { SCROLLER_SELECTOR } from '#source/pages/page-scroll';
import { placeReader } from '#source/pages/part-places';
import { quotedText } from '#source/pages/quoted-text';
import { passEveryScreen } from '#source/pages/skip-motion';
import { switchBlinks } from '#source/pages/text-blinks';
import { TOGGLE_SELECTOR } from '#source/pages/theme';

const LISTED_PART_COUNT = 3;
const TOLERANCE_IN_PIXELS = 1;

export async function themeSwitchProblems(page: Page): Promise<ReadonlyArray<string>> {
  const toggle = page.locator(TOGGLE_SELECTOR).first();
  if ((await toggle.count()) === 0) {
    return [];
  }
  await passEveryScreen(page);
  await scrollToMiddle(page);
  const readPlaces = await placeReader(page, `[aria-hidden="true"], ${TOGGLE_SELECTOR}`);
  const before = await readPlaces();
  const blinks = await switchBlinks(page, toggle);
  const after = await readPlaces();
  await toggle.dispatchEvent('click');
  const back = await readPlaces();
  return [blinkProblems(blinks), moveProblems({ after, back, before })].flat();
}

function blinkProblems(blinks: ReadonlyArray<TextBlink>): ReadonlyArray<string> {
  const groups = Map.groupBy(blinks, ({ cause }) => cause);
  return Array.from(groups, ([cause, texts]) => {
    const names = new Set(texts.map(({ text }) => quotedText(text)));
    const lowest = Math.min(...texts.map(({ contrast }) => contrast));
    return `hides ${[...names].join(', ')} for a moment when the theme changes, since the contrast falls to ${lowest.toFixed(1)} during the transition of ${cause}, finish the color transitions that the theme starts`;
  });
}

function moveProblems({ after, back, before }: SwitchPlaces): ReadonlyArray<string> {
  const scrolledInPixels = after.scrollTop - before.scrollTop;
  const names: string[] = [];
  for (const [index, { name }] of before.parts.entries()) {
    const distance = movedDistance(before, after, index);
    if (
      distance <= TOLERANCE_IN_PIXELS ||
      movedDistance(before, back, index) > TOLERANCE_IN_PIXELS
    ) {
      continue;
    }
    names.push(`${name} by ${distance.toFixed(0)} pixels`);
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

function movedDistance(before: PagePlaces, after: PagePlaces, index: number): number {
  const [one, other] = [before.parts[index], after.parts[index]];
  if (one?.isVisible !== true || other?.isVisible !== true) {
    return 0;
  }
  const scrolledInPixels = after.scrollTop - before.scrollTop;
  const side = Math.max(Math.abs(other.left - one.left), Math.abs(other.right - one.right));
  const moves = [other.bottom - one.bottom, other.top - one.top];
  const onScreen = Math.max(...moves.map((move) => Math.abs(move)));
  const inContent = Math.max(...moves.map((move) => Math.abs(move + scrolledInPixels)));
  return Math.max(side, Math.min(onScreen, inContent));
}

async function scrollToMiddle(page: Page): Promise<void> {
  await page.locator(SCROLLER_SELECTOR).evaluate((scroller) => {
    const sideCount = 2;
    const top = (scroller.scrollHeight - scroller.clientHeight) / sideCount;
    scroller.scrollTo({ behavior: 'instant', top });
  });
}

type SwitchPlaces = { after: PagePlaces; back: PagePlaces; before: PagePlaces };

import type { Page } from '@playwright/test';
import type { Look, PartChange } from '#source/pages/control-look';
import type { PagePart, PagePoint } from '#source/pages/page-point';
import { controlLook, controlsOfPage, isDriven, lookChanges } from '#source/pages/control-look';
import { showAround } from '#source/pages/motion-around';
import { reachableCenter } from '#source/pages/page-point';
import { settle } from '#source/pages/page-scroll';
import { shortText } from '#source/pages/part-label';
import { skipMotionAround } from '#source/pages/skip-motion';

const COLOR_PATTERN = /color$|^(?:fill|stroke)$/u;
const COVERED_SHARE = 0.95;
const PICTURE_LIMIT_IN_MILLISECONDS = 10_000;
const movingProperties = ['rotate', 'scale', 'transform', 'translate'] as const;

export async function controlMotionProblems(page: Page): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  await page.route('**/*', (route) =>
    route.request().isNavigationRequest() ? route.abort('aborted') : route.fallback(),
  );
  await forEachControl(page, async (control) => {
    await page.mouse.move(control.leftInPixels, control.topInPixels);
    const hover = await changeOf(control);
    const cardAtRest = await control.part.evaluate(readCoveredCard, COVERED_SHARE);
    await page.mouse.down();
    const press = await changeOf({ ...control, look: hover.look });
    const hasOpened = await control.part.evaluate(isOpened);
    const cardUnderPress = await control.part.evaluate(readCoveredCard, COVERED_SHARE);
    const hasAnswered = press.hasChanged || hasOpened || cardUnderPress !== cardAtRest;
    const changes = [
      { ...hover, moment: 'on hover' },
      { ...press, moment: 'when pressed' },
    ];
    if (control.canBeChosen) {
      await page.mouse.up();
      const chosen = await changeOf({ ...control, ...press });
      changes.push({ ...chosen, moment: 'when chosen' });
    }
    await release(page);
    if (hasOpened) {
      await page.keyboard.press('Escape');
      await settle(page);
    }
    for (const { abruptChanges, moment } of withoutTradedColors(changes)) {
      if (abruptChanges.length === 0) {
        continue;
      }
      const properties = new Set(abruptChanges.map(({ property }) => property));
      problems.push(
        `${control.label} changes ${[...properties].join(', ')} at once ${moment}, give it a transition`,
      );
    }
    if (!hasAnswered && !control.isDrawnByBrowser) {
      problems.push(`${control.label} does not answer a press`);
    }
  });
  return problems;
}

export async function reducedMotionProblems(page: Page): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  await forEachControl(page, async ({ label, leftInPixels, part, topInPixels }) => {
    const rest = await part.evaluate(readBoxes);
    await page.mouse.move(leftInPixels, topInPixels);
    await page.mouse.down();
    await skipMotionAround(part);
    const pressed = await part.evaluate(readBoxes);
    await release(page);
    await skipMotionAround(part);
    const isMoved = rest.some(
      (box, index) => box != null && pressed[index] != null && box !== pressed[index],
    );
    if (isMoved) {
      problems.push(`${label} moves under the pointer with reduced motion`);
    }
  });
  return problems;
}

async function changeOf({ look, part }: Control): Promise<ControlChange> {
  await skipMotionAround(part);
  const { animatedNames, easedNames, hasNewMotion, look: after } = await controlLook(part);
  const changes = lookChanges(look, after).filter((change) => !isDriven(change, animatedNames));
  const changesWithoutMotion = changes.filter(
    ({ name, property }) => !easedNames.includes(`${name}/${property}`),
  );
  const movingNames = new Set([animatedNames, easedNames].flat());
  return {
    abruptChanges: changesWithoutMotion.filter(({ name, property }) => {
      const isColorOfMovingMark =
        COLOR_PATTERN.test(property) &&
        !name.endsWith('-0') &&
        movingProperties.some((moving) => movingNames.has(`${name}/${moving}`));
      return !isColorOfMovingMark;
    }),
    hasChanged: hasNewMotion || changes.length > 0,
    look: after,
    tradingNames: tradingNames(changesWithoutMotion, after),
  };
}

async function forEachControl(
  page: Page,
  visit: (control: Control) => Promise<void>,
): Promise<void> {
  await page.evaluate(loadPictures, PICTURE_LIMIT_IN_MILLISECONDS);
  for (const part of await controlsOfPage(page)) {
    await showAround(part);
    const point = await reachableCenter(part);
    if (point == null) {
      continue;
    }
    const { name, word, ...control } = await part.evaluate(readControl);
    const { look } = await controlLook(part);
    await visit({ ...point, ...control, label: `the ${word} "${shortText(name)}"`, look, part });
  }
}

function isOpened(control: Element): boolean {
  return control.ariaHasPopup != null && control.ariaExpanded === 'true';
}

async function loadPictures(limitInMilliseconds: number): Promise<void> {
  const loads: Promise<unknown>[] = [];
  for (const image of document.images) {
    if (image.complete) {
      continue;
    }
    loads.push(
      new Promise((resolve) => {
        image.addEventListener('load', resolve, { once: true });
        image.addEventListener('error', resolve, { once: true });
        image.loading = 'eager';
      }),
    );
  }
  const limit = new Promise((resolve) => {
    setTimeout(resolve, limitInMilliseconds);
  });
  await Promise.race([Promise.all(loads), limit]);
}

function readBoxes(control: Element): ReadonlyArray<string | null> {
  const field = control instanceof HTMLLabelElement ? control.control : null;
  const parts = field == null ? [control] : [control, field, ...control.querySelectorAll('*')];
  return parts.map((part) =>
    part.getClientRects().length === 0 ? null : JSON.stringify(part.getBoundingClientRect()),
  );
}

function readControl(control: Element): ReadControl {
  const field = control instanceof HTMLLabelElement ? control.control : null;
  const isDrawnByBrowser =
    field != null &&
    getComputedStyle(field).appearance !== 'none' &&
    field.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const word = control.matches('a') ? 'link' : 'button';
  return {
    canBeChosen: field != null && control.querySelector('a[href], button') == null,
    isDrawnByBrowser,
    name: control.ariaLabel ?? control.textContent,
    word: field == null ? word : 'choice',
  };
}

function partsAround(part: string, look: Look): ReadonlyArray<string> {
  const { parentName = '' } = look[part] ?? {};
  return parentName.length > 0 ? [part, ...partsAround(parentName, look)] : [part];
}

function tradingNames(changes: ReadonlyArray<PartChange>, look: Look): ReadonlyArray<string> {
  const names: string[] = [];
  const surfaces = new Set(
    changes.flatMap(({ name, property }) => (property === 'background-color' ? [name] : [])),
  );
  for (const { name, property } of changes) {
    if (property !== 'color') {
      continue;
    }
    const surface = partsAround(name, look)
      .flatMap((part) => [part, `${part}::before`, `${part}::after`])
      .find((part) => surfaces.has(part) && look[part]?.isSurface === true);
    if (surface != null) {
      names.push(name, surface);
    }
  }
  return names;
}

function withoutTradedColors(changes: ReadonlyArray<MomentChange>): ReadonlyArray<MomentChange> {
  const names = new Set(changes.flatMap((change) => change.tradingNames));
  return changes.map(({ abruptChanges, ...change }) => ({
    ...change,
    abruptChanges: abruptChanges.filter(
      ({ name, property }) => !(names.has(name) && COLOR_PATTERN.test(property)),
    ),
  }));
}

function readCoveredCard(control: Element, coveredShare: number): string | null {
  const card = control instanceof HTMLElement ? control.offsetParent : null;
  const { height, width } = control.getBoundingClientRect();
  const box = card?.getBoundingClientRect();
  const isCovered =
    box != null && height >= box.height * coveredShare && width >= box.width * coveredShare;
  if (card == null || !isCovered || getComputedStyle(control).position !== 'absolute') {
    return null;
  }
  const { backgroundColor, boxShadow, filter, opacity, scale, transform } = getComputedStyle(card);
  return [backgroundColor, boxShadow, filter, opacity, scale, transform].join(' ');
}

async function release(page: Page): Promise<void> {
  await page.mouse.move(0, 0);
  await page.mouse.up();
}

type ChoiceState = { canBeChosen: boolean; isDrawnByBrowser: boolean };

type Control = ChoiceState & ControlLabel & MeasuredLook & PagePoint;

type ControlChange = {
  abruptChanges: ReadonlyArray<PartChange>;
  hasChanged: boolean;
  look: Look;
  tradingNames: ReadonlyArray<string>;
};

type ControlLabel = { label: string };

type ControlName = { name: string; word: string };

type MeasuredLook = { look: Look; part: PagePart };

type Moment = { moment: string };

type MomentChange = ControlChange & Moment;

type ReadControl = ChoiceState & ControlName;

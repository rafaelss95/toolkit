import type { Page } from '@playwright/test';
import type { Look } from '#source/pages/control-look';
import type { PagePart, PagePoint } from '#source/pages/page-point';
import { controlLook, controlsOfPage, lookChanges } from '#source/pages/control-look';
import { showAround } from '#source/pages/motion-around';
import { reachableCenter } from '#source/pages/page-point';
import { shortText } from '#source/pages/part-label';
import { skipMotionAround } from '#source/pages/skip-motion';

const COLOR_PATTERN = /color$|^(?:fill|stroke)$/u;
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
    await page.mouse.down();
    const press = await changeOf({ ...control, look: hover.look, motions: hover.motions });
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
    for (const { abruptProperties, moment } of withoutTradedColors(changes)) {
      if (abruptProperties.length === 0) {
        continue;
      }
      problems.push(
        `${control.label} changes ${abruptProperties.join(', ')} at once ${moment}, give it a transition`,
      );
    }
    if (!press.hasChanged && !control.isDrawnByBrowser) {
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

async function changeOf({ look, motions, part }: Control): Promise<ControlChange> {
  const currentMotions = await part.evaluate(readMotions);
  const hasNewMotion = currentMotions.some((motion) => !motions.includes(motion));
  await skipMotionAround(part);
  const { animatedNames, easedNames, look: after } = await controlLook(part);
  const changes = lookChanges(look, after).filter(
    ({ name, property }) => !animatedNames.includes(`${name}/${property}`),
  );
  const abrupt = changes.filter(
    ({ name, property }) => !easedNames.includes(`${name}/${property}`),
  );
  const movingNames = new Set([animatedNames, easedNames].flat());
  const abruptProperties = abrupt.flatMap(({ name, property }) => {
    const isColorOfMovingMark =
      COLOR_PATTERN.test(property) &&
      !name.endsWith('-0') &&
      movingProperties.some((moving) => movingNames.has(`${name}/${moving}`));
    return isColorOfMovingMark ? [] : [property];
  });
  return {
    abruptProperties: [...new Set(abruptProperties)],
    areColorsTraded: ['background-color', 'color'].every((color) =>
      abrupt.some(({ property }) => property === color),
    ),
    hasChanged: hasNewMotion || changes.length > 0,
    look: after,
    motions: await part.evaluate(readMotions),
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
    await visit({
      ...point,
      ...control,
      label: `the ${word} "${shortText(name)}"`,
      look,
      motions: await part.evaluate(readMotions),
      part,
    });
  }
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
    globalThis.setTimeout(resolve, limitInMilliseconds);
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

function readMotions(control: Element): ReadonlyArray<string> {
  const motions: string[] = [];
  for (const animation of control.getAnimations({ subtree: control.matches('label') })) {
    const { effect } = animation;
    const isOfControl = effect instanceof KeyframeEffect && effect.target === control;
    if (animation instanceof CSSTransition || !(animation instanceof CSSAnimation || isOfControl)) {
      continue;
    }
    if (animation.id.length === 0) {
      animation.id =
        animation instanceof CSSAnimation ? animation.animationName : crypto.randomUUID();
    }
    motions.push(animation.id);
  }
  return motions;
}

function withoutTradedColors(changes: ReadonlyArray<AbruptChange>): ReadonlyArray<AbruptChange> {
  const isTraded = changes.some(({ areColorsTraded }) => areColorsTraded);
  return changes.map(({ abruptProperties, ...change }) => ({
    ...change,
    abruptProperties: abruptProperties.filter(
      (property) => !(isTraded && COLOR_PATTERN.test(property)),
    ),
  }));
}

async function release(page: Page): Promise<void> {
  await page.mouse.move(0, 0);
  await page.mouse.up();
}

type AbruptChange = {
  abruptProperties: ReadonlyArray<string>;
  areColorsTraded: boolean;
  moment: string;
};

type ChoiceState = { canBeChosen: boolean; isDrawnByBrowser: boolean };

type Control = ChoiceState & ControlLabel & MeasuredLook & PagePoint;

type ControlChange = {
  abruptProperties: ReadonlyArray<string>;
  areColorsTraded: boolean;
  hasChanged: boolean;
  look: Look;
  motions: ReadonlyArray<string>;
};

type ControlLabel = { label: string };

type ControlName = { name: string; word: string };

type MeasuredLook = { look: Look; motions: ReadonlyArray<string>; part: PagePart };

type ReadControl = ChoiceState & ControlName;

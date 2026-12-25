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

export async function controlMotionProblems(page: Page): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  await page.route('**/*', (route) =>
    route.request().isNavigationRequest() ? route.abort('aborted') : route.fallback(),
  );
  await forEachControl(page, async (control) => {
    await page.mouse.move(control.leftInPixels, control.topInPixels);
    const hover = await changeOf(page, control);
    await page.mouse.down();
    const press = await changeOf(page, { ...control, look: hover.look, motions: hover.motions });
    const changes = [
      { abruptProperties: hover.abruptProperties, moment: 'on hover' },
      { abruptProperties: press.abruptProperties, moment: 'when pressed' },
    ];
    if (control.canBeChosen) {
      await page.mouse.up();
      const { abruptProperties } = await changeOf(page, { ...control, ...press });
      changes.push({ abruptProperties, moment: 'when chosen' });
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
    const isMoved = rest.some(
      (box, index) => box != null && pressed[index] != null && box !== pressed[index],
    );
    if (isMoved) {
      problems.push(`${label} moves under the pointer with reduced motion`);
    }
  });
  return problems;
}

async function changeOf(page: Page, { look, motions, part }: Control): Promise<ControlChange> {
  const currentMotions = await part.evaluate(readMotions);
  const hasNewMotion = currentMotions.some((motion) => !motions.includes(motion));
  await skipMotionAround(part);
  const after = await controlLook(part);
  const transitioned = await page.evaluate(takeTransitions);
  const changes = lookChanges(look, after);
  const abruptProperties = new Set<string>();
  for (const { name, property } of hasNewMotion ? [] : changes) {
    if (transitioned.includes(`${name}/${property}`)) {
      continue;
    }
    abruptProperties.add(property);
  }
  return {
    abruptProperties: [...abruptProperties],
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
    await page.evaluate(takeTransitions);
    const { name, word, ...control } = await part.evaluate(readControl);
    await visit({
      ...point,
      ...control,
      label: `the ${word} "${shortText(name)}"`,
      look: await controlLook(part),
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
    if (animation instanceof CSSTransition) {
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
  const isTraded = changes.some(({ abruptProperties }) =>
    ['background-color', 'color'].every((property) => abruptProperties.includes(property)),
  );
  return changes.map(({ abruptProperties, moment }) => ({
    abruptProperties: abruptProperties.filter(
      (property) => !(isTraded && COLOR_PATTERN.test(property)),
    ),
    moment,
  }));
}

async function release(page: Page): Promise<void> {
  await page.mouse.move(0, 0);
  await page.mouse.up();
}

function takeTransitions(): ReadonlyArray<string> {
  const { toolkitTransitions = '' } = document.documentElement.dataset;
  delete document.documentElement.dataset.toolkitTransitions;
  return toolkitTransitions.split(' ');
}

type AbruptChange = { abruptProperties: ReadonlyArray<string>; moment: string };

type ChoiceState = { canBeChosen: boolean; isDrawnByBrowser: boolean };

type Control = ChoiceState & ControlLabel & MeasuredLook & PagePoint;

type ControlChange = {
  abruptProperties: ReadonlyArray<string>;
  hasChanged: boolean;
  look: Look;
  motions: ReadonlyArray<string>;
};

type ControlLabel = { label: string };

type ControlName = { name: string; word: string };

type MeasuredLook = { look: Look; motions: ReadonlyArray<string>; part: PagePart };

type ReadControl = ChoiceState & ControlName;

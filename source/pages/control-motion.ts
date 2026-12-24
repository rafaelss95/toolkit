import type { Page } from '@playwright/test';
import type { Look } from '#source/pages/control-look';
import type { PagePoint } from '#source/pages/page-point';
import { controlLook, lookChanges, markControls } from '#source/pages/control-look';
import { showAround, skipMotionAround } from '#source/pages/motion-around';
import { reachableCenter } from '#source/pages/page-point';
import { stayOnPage } from '#source/pages/stay-on-page';

const CONTROL_ATTRIBUTE_NAME = 'data-toolkit-control';

export async function controlMotionProblems(page: Page): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  await stayOnPage(page);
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
    for (const { abruptProperties, moment } of changes) {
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
  await forEachControl(page, async ({ index, label, leftInPixels, topInPixels }) => {
    const element = page.locator(controlSelector(index));
    const rest = await element.evaluate(readBoxes);
    await page.mouse.move(leftInPixels, topInPixels);
    await page.mouse.down();
    await skipMotionAround(page, controlSelector(index));
    const pressed = await element.evaluate(readBoxes);
    await release(page);
    if (rest !== pressed) {
      problems.push(`${label} moves under the pointer with reduced motion`);
    }
  });
  return problems;
}

async function changeOf(page: Page, { index, look, motions }: Control): Promise<ControlChange> {
  const element = page.locator(controlSelector(index));
  const currentMotions = await element.evaluate(readMotions);
  const hasNewMotion = currentMotions.some((motion) => !motions.includes(motion));
  await skipMotionAround(page, controlSelector(index));
  const after = await controlLook(element);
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
    motions: await element.evaluate(readMotions),
  };
}

function controlSelector(index: number): string {
  return `[${CONTROL_ATTRIBUTE_NAME}="${String(index)}"]`;
}

async function forEachControl(
  page: Page,
  visit: (control: Control) => Promise<void>,
): Promise<void> {
  const controlCount = await markControls(page, CONTROL_ATTRIBUTE_NAME);
  for (let index = 0; index < controlCount; index += 1) {
    const element = page.locator(controlSelector(index));
    await showAround(page, controlSelector(index));
    const point = await reachableCenter(element);
    if (point == null) {
      continue;
    }
    await page.evaluate(takeTransitions);
    await visit({
      ...point,
      ...(await element.evaluate(readControl)),
      index,
      look: await controlLook(element),
      motions: await element.evaluate(readMotions),
    });
  }
}

function readBoxes(control: Element): string {
  const parts = control.matches('label') ? [control, ...control.querySelectorAll('*')] : [control];
  return JSON.stringify(parts.map((part) => part.getBoundingClientRect()));
}

function readControl(control: Element): NamedControl {
  const field = control instanceof HTMLLabelElement ? control.control : null;
  const name = (control.getAttribute('aria-label') ?? control.textContent)
    .replaceAll(/\s+/gu, ' ')
    .trim();
  const isDrawnByBrowser =
    field != null &&
    getComputedStyle(field).appearance !== 'none' &&
    field.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const word = control.matches('a') ? 'link' : 'button';
  return {
    canBeChosen: field != null && control.querySelector('a[href], button') == null,
    isDrawnByBrowser,
    label: `the ${field == null ? word : 'choice'} "${name}"`,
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

async function release(page: Page): Promise<void> {
  await page.mouse.move(0, 0);
  await page.mouse.up();
}

function takeTransitions(): ReadonlyArray<string> {
  const { toolkitTransitions = '' } = document.documentElement.dataset;
  delete document.documentElement.dataset.toolkitTransitions;
  return toolkitTransitions.split(' ');
}

type Control = MeasuredLook & NamedControl & PagePoint;

type ControlChange = {
  abruptProperties: ReadonlyArray<string>;
  hasChanged: boolean;
  look: Look;
  motions: ReadonlyArray<string>;
};

type MeasuredLook = { index: number; look: Look; motions: ReadonlyArray<string> };

type NamedControl = { canBeChosen: boolean; isDrawnByBrowser: boolean; label: string };

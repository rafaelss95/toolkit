import type { Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { settle } from '#source/pages/page-scroll';

const CONTROL_ATTRIBUTE_NAME = 'data-toolkit-control';
const MAXIMUM_SCROLL_COUNT = 3;
const PICTURE_LIMIT_IN_MILLISECONDS = 5000;
const lookProperties = [
  'background-color',
  'border-top-color',
  'box-shadow',
  'color',
  'fill',
  'opacity',
  'rotate',
  'scale',
  'stroke',
  'text-decoration-color',
  'transform',
  'translate',
] as const;
const wholeShare: ControlShare = { count: 1, index: 0 };

export async function controlMotionProblems(
  page: Page,
  share = wholeShare,
): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  await forEachControl(page, share, async (control) => {
    await page.mouse.move(control.leftInPixels, control.topInPixels);
    const hover = await changeOf(page, control);
    await page.mouse.down();
    const press = await changeOf(page, { ...control, look: hover.look, motions: hover.motions });
    await release(page);
    for (const [moment, { abruptProperties }] of [
      ['on hover', hover],
      ['when pressed', press],
    ] as const) {
      if (abruptProperties.length === 0) {
        continue;
      }
      problems.push(
        `${control.label} changes ${abruptProperties.join(', ')} at once ${moment}, give it a transition`,
      );
    }
    if (!press.hasChanged) {
      problems.push(`${control.label} does not answer a press`);
    }
  });
  return problems;
}

export async function reducedMotionProblems(page: Page): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  await forEachControl(page, wholeShare, async ({ index, label, leftInPixels, topInPixels }) => {
    const element = page.locator(controlSelector(index));
    const rest = await element.boundingBox();
    await page.mouse.move(leftInPixels, topInPixels);
    await page.mouse.down();
    await settle(page);
    const pressed = await element.boundingBox();
    await release(page);
    if (JSON.stringify(rest) !== JSON.stringify(pressed)) {
      problems.push(`${label} moves under the pointer with reduced motion`);
    }
  });
  return problems;
}

export function changedProperties(before: Look, after: Look): ReadonlyArray<string> {
  const changed: string[] = [];
  for (const [property, value] of Object.entries(after)) {
    const followsText =
      property !== 'color' && before[property] === before.color && value === after.color;
    if (before[property] === value || followsText) {
      continue;
    }
    changed.push(property);
  }
  return changed;
}

async function changeOf(page: Page, { index, look, motions }: Control): Promise<ControlChange> {
  const element = page.locator(controlSelector(index));
  const currentMotions = await element.evaluate(readMotions);
  const hasNewMotion = currentMotions.some((motion) => !motions.includes(motion));
  await settle(page);
  const after = await element.evaluate(readLook, lookProperties);
  const transitioned = await page.evaluate(takeTransitions);
  const changed = changedProperties(look, after);
  return {
    abruptProperties: hasNewMotion
      ? []
      : changed.filter((property) => !transitioned.includes(property)),
    hasChanged: hasNewMotion || changed.length > 0,
    look: after,
    motions: await element.evaluate(readMotions),
  };
}

function controlSelector(index: number): string {
  return `[${CONTROL_ATTRIBUTE_NAME}="${String(index)}"]`;
}

async function forEachControl(
  page: Page,
  share: ControlShare,
  visit: (control: Control) => Promise<void>,
): Promise<void> {
  const looks = await page.evaluate(markControls, CONTROL_ATTRIBUTE_NAME);
  for (const [index, name] of looks.entries()) {
    if (shareOf(name, share.count) !== share.index) {
      continue;
    }
    const point = await shownPoint(page, index);
    if (point == null) {
      continue;
    }
    const element = page.locator(controlSelector(index));
    await page.evaluate(takeTransitions);
    const look = await element.evaluate(readLook, lookProperties);
    await visit({ ...point, index, look, motions: await element.evaluate(readMotions) });
  }
}

async function loadShownPictures(limitInMilliseconds: number): Promise<number> {
  const pictures = [...document.images].filter((image) => !image.complete);
  if (pictures.length === 0) {
    return 0;
  }
  const entries = await new Promise<ReadonlyArray<IntersectionObserverEntry>>((resolve) => {
    const observer = new IntersectionObserver((seenEntries) => {
      for (const { target } of seenEntries) {
        observer.unobserve(target);
      }
      resolve(seenEntries);
    });
    for (const picture of pictures) {
      observer.observe(picture);
    }
  });
  const loads: Promise<unknown>[] = [];
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting || !(target instanceof HTMLImageElement) || target.complete) {
      continue;
    }
    loads.push(
      new Promise((resolve) => {
        target.addEventListener('load', resolve, { once: true });
        target.addEventListener('error', resolve, { once: true });
      }),
    );
  }
  const limit = new Promise((resolve) => {
    globalThis.setTimeout(resolve, limitInMilliseconds);
  });
  await Promise.race([Promise.all(loads), limit]);
  return loads.length;
}

function markControls(attributeName: string): ReadonlyArray<string> {
  const looks = new Set<string>();
  const selector = 'a[href], button, summary, [role="button"], [role="tab"]';
  for (const control of document.querySelectorAll(selector)) {
    const look = [control.tagName, ...[...control.classList].toSorted()].join('.');
    if (
      looks.has(look) ||
      !control.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ||
      control.matches(':disabled, [aria-disabled="true"]')
    ) {
      continue;
    }
    control.setAttribute(attributeName, String(looks.size));
    looks.add(look);
  }
  document.addEventListener('transitionrun', ({ propertyName, target }) => {
    if (target instanceof Element && target.hasAttribute(attributeName)) {
      document.documentElement.dataset.toolkitTransitions = `${document.documentElement.dataset.toolkitTransitions ?? ''} ${propertyName}`;
    }
  });
  return [...looks];
}

function reachablePoint(control: Element): ControlPoint | null {
  const { height, left, top, width } = control.getBoundingClientRect();
  const sideCount = 2;
  const leftInPixels = left + width / sideCount;
  const topInPixels = top + height / sideCount;
  const hit = document.elementFromPoint(leftInPixels, topInPixels);
  if (hit == null || !control.contains(hit)) {
    return null;
  }
  const name = (control.getAttribute('aria-label') ?? control.textContent ?? '')
    .replaceAll(/\s+/gu, ' ')
    .trim();
  return {
    label: `the ${control.matches('a') ? 'link' : 'button'} "${name}"`,
    leftInPixels,
    topInPixels,
  };
}

function readLook(control: Element, properties: ReadonlyArray<string>): Look {
  const style = getComputedStyle(control);
  return Object.fromEntries(
    properties.map((property) => [property, style.getPropertyValue(property)]),
  );
}

function readMotions(control: Element): ReadonlyArray<string> {
  const motions: string[] = [];
  for (const animation of control.getAnimations()) {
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
  await settle(page);
}

function shareOf(name: string, count: number): number {
  return createHash('sha256').update(name).digest().readUInt32BE() % count;
}

async function shownPoint(page: Page, index: number): Promise<ControlPoint | null> {
  const element = page.locator(controlSelector(index));
  let point: ControlPoint | null = null;
  for (let scrollCount = 0; scrollCount < MAXIMUM_SCROLL_COUNT; scrollCount += 1) {
    await element.evaluate((control) => {
      control.scrollIntoView({ behavior: 'instant', block: 'center' });
    });
    const loadedCount = await page.evaluate(loadShownPictures, PICTURE_LIMIT_IN_MILLISECONDS);
    await settle(page);
    point = await element.evaluate(reachablePoint);
    if (loadedCount === 0 && point != null) {
      break;
    }
  }
  return point;
}

function takeTransitions(): ReadonlyArray<string> {
  const { toolkitTransitions = '' } = document.documentElement.dataset;
  delete document.documentElement.dataset.toolkitTransitions;
  return toolkitTransitions.split(' ');
}

type Control = ControlPoint & MeasuredLook;

type ControlChange = {
  abruptProperties: ReadonlyArray<string>;
  hasChanged: boolean;
  look: Look;
  motions: ReadonlyArray<string>;
};

type ControlPoint = { label: string; leftInPixels: number; topInPixels: number };

export type ControlShare = { count: number; index: number };

type Look = Readonly<Record<string, string>>;

type MeasuredLook = { index: number; look: Look; motions: ReadonlyArray<string> };

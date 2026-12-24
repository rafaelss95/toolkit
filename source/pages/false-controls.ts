import type { Page } from '@playwright/test';
import type { PagePart } from '#source/pages/page-point';
import type { NamedPart } from '#source/pages/part-label';
import { showAround, skipMotionAround, stopStyledMotion } from '#source/pages/motion-around';
import { reachableCenter } from '#source/pages/page-point';
import { partLabel } from '#source/pages/part-label';
import { stateRules } from '#source/pages/state-rules';
import { stayOnPage } from '#source/pages/stay-on-page';

const MAXIMUM_PRESS_COUNT = 3;
const PART_ATTRIBUTE_NAME = 'data-toolkit-false-control';
const lookProperties = [
  'background-color',
  'border-top-color',
  'box-shadow',
  'color',
  'filter',
  'opacity',
] as const;

export async function falseControlProblems(page: Page): Promise<ReadonlyArray<string>> {
  await stopStyledMotion(page);
  const rules = await stateRules(page, ':active');
  await page.evaluate(markReactingParts, {
    attributeName: PART_ATTRIBUTE_NAME,
    pressedSelectors: rules.map(({ selector }) => selector),
  });
  const parts = await page.$$(`[${PART_ATTRIBUTE_NAME}]`);
  if (parts.length === 0) {
    return [];
  }
  await stayOnPage(page);
  let requestCount = 0;
  page.on('request', () => {
    requestCount += 1;
  });
  const readAnswers = async (): Promise<string> =>
    [requestCount, await page.evaluate(readPageState)].join(' ');
  await page.evaluate(countAnswers, PART_ATTRIBUTE_NAME);
  const problems: string[] = [];
  for (const part of parts) {
    const press = await silentPress(page, part, readAnswers);
    if (press == null || (!press.hasPointer && !press.hasReaction)) {
      continue;
    }
    problems.push(
      press.hasReaction
        ? `${press.label} answers a press and does nothing, take its :active style away or make it a button`
        : `${press.label} shows cursor: pointer and does nothing, take the cursor away or make it a button`,
    );
  }
  return problems;
}

function countAnswers(attributeName: string): void {
  const { dataset } = document.documentElement;
  const addAnswer = (): void => {
    dataset.toolkitAnswers = String(Number(dataset.toolkitAnswers ?? '0') + 1);
  };
  const addMotion = ({ target }: Event): void => {
    const part = target instanceof Element ? target.closest(`[${attributeName}]`) : null;
    const isMovedByScript = part
      ?.getAnimations({ subtree: true })
      .some((motion) => !(motion instanceof CSSAnimation || motion instanceof CSSTransition));
    if (isMovedByScript === true) {
      addAnswer();
    }
  };
  globalThis.addEventListener('beforeunload', addAnswer);
  globalThis.addEventListener('click', addMotion);
  globalThis.addEventListener('pointerdown', addMotion);
  globalThis.open = (): null => {
    addAnswer();
    return null;
  };
}

function markReactingParts({ attributeName, pressedSelectors }: PartSearch): void {
  const control =
    'a[href], area, audio, button, canvas, embed, iframe, input, label, object, option, select, summary, textarea, video, [contenteditable], [role="button"], [role="checkbox"], [role="link"], [role="menuitem"], [role="option"], [role="radio"], [role="slider"], [role="switch"], [role="tab"]';
  const answering = `${control}, :is(${control}) *, :has(${control}), [tabindex]:not([tabindex="-1"])`;
  const plainCursors = new Set(['auto', 'default', 'pointer']);
  const looks = new Set<string>();
  for (const part of document.querySelectorAll(`body :not(${answering})`)) {
    const { cursor } = getComputedStyle(part);
    const isPointed =
      cursor === 'pointer' && getComputedStyle(part.parentElement ?? part).cursor !== 'pointer';
    const isReacting = isPointed || pressedSelectors.some((selector) => part.matches(selector));
    const look = [part.tagName, ...[...part.classList].toSorted()].join('.');
    if (
      !(isReacting && plainCursors.has(cursor)) ||
      looks.has(look) ||
      !part.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ) {
      continue;
    }
    part.setAttribute(attributeName, '');
    looks.add(look);
  }
}

function readPageState(): string {
  const { body, documentElement } = document;
  return [documentElement.dataset.toolkitAnswers, location.href, body.outerHTML].join(' ');
}

function readPart(part: HTMLElement, properties: ReadonlyArray<string>): ReactingPart {
  const style = getComputedStyle(part);
  const looks = properties.map((property) => style.getPropertyValue(property));
  return {
    classNames: [...part.classList],
    hasPointer: style.cursor === 'pointer',
    localName: part.localName,
    look: JSON.stringify([part.getBoundingClientRect(), looks]),
    text: part.ariaLabel ?? part.textContent,
  };
}

async function silentPress(
  page: Page,
  part: PagePart,
  readAnswers: () => Promise<string>,
): Promise<Press | null> {
  await showAround(part);
  for (let pressCount = 0; pressCount < MAXIMUM_PRESS_COUNT; pressCount += 1) {
    const center = await reachableCenter(part);
    if (center == null) {
      return null;
    }
    await page.mouse.move(center.leftInPixels, center.topInPixels);
    await skipMotionAround(part);
    const answers = await readAnswers();
    const rest = await part.evaluate(readPart, lookProperties);
    await page.mouse.down();
    await skipMotionAround(part);
    const pressed = await part.evaluate(readPart, lookProperties);
    await page.mouse.up();
    await skipMotionAround(part);
    if ((await readAnswers()) === answers) {
      return {
        hasPointer: rest.hasPointer,
        hasReaction: rest.look !== pressed.look,
        label: partLabel(rest),
      };
    }
  }
  return null;
}

type PartSearch = { attributeName: string; pressedSelectors: ReadonlyArray<string> };

type Press = { hasPointer: boolean; hasReaction: boolean; label: string };

type PressLook = { hasPointer: boolean; look: string };

type ReactingPart = NamedPart & PressLook;

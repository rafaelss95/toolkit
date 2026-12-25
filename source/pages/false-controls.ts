import type { Page } from '@playwright/test';
import type { PagePart } from '#source/pages/page-point';
import type { NamedPart } from '#source/pages/part-label';
import { showAround, stopStyledMotion } from '#source/pages/motion-around';
import { reachableCenter } from '#source/pages/page-point';
import { withoutLeaving } from '#source/pages/page-visit';
import { partLabel } from '#source/pages/part-label';
import { skipMotionAround } from '#source/pages/skip-motion';
import { stateRules } from '#source/pages/state-rules';

const LISTENING_ATTRIBUTE_NAME = 'data-toolkit-listening';
const PART_ATTRIBUTE_NAME = 'data-toolkit-false-control';
const PRESS_EVENT_PATTERN =
  /^(?:click|dblclick|mousedown|mouseup|pointerdown|pointerup|touchend|touchstart)$/u;
const lookProperties = [
  'background-color',
  'border-top-color',
  'box-shadow',
  'color',
  'filter',
  'opacity',
  'rotate',
  'scale',
  'transform',
  'translate',
] as const;

export async function falseControlProblems(page: Page): Promise<ReadonlyArray<string>> {
  await stopStyledMotion(page);
  await markListeningParts(page);
  const rules = await stateRules(page, ':active');
  await page.evaluate(markReactingParts, {
    attributeName: PART_ATTRIBUTE_NAME,
    listeningAttributeName: LISTENING_ATTRIBUTE_NAME,
    pressedSelectors: rules.map(({ selector }) => selector),
  });
  return withoutLeaving(page, () => pressProblems(page));
}

async function pressProblems(page: Page): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  const watch = await page.evaluateHandle(watchAnswers);
  for (const part of await page.$$(`[${PART_ATTRIBUTE_NAME}]`)) {
    const press = await pressOf(page, part);
    if (press == null || !(press.hasPointer || press.hasReaction)) {
      continue;
    }
    if (await part.evaluate(isAnswered, watch)) {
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

async function isAnswered(part: Element, { press, takeChanges }: AnswerWatch): Promise<boolean> {
  const answersOf = async (target: Element): Promise<PressAnswers> => {
    const atOnce = press(target);
    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });
    return { atOnce, late: takeChanges() };
  };
  const before = await answersOf(document.body);
  const own = await answersOf(part);
  const after = await answersOf(document.body);
  const pageChanges = new Set([before.late, after.late].flat());
  return own.atOnce !== after.atOnce || own.late.some((change) => !pageChanges.has(change));
}

async function markListeningParts(page: Page): Promise<void> {
  const session = await page.context().newCDPSession(page);
  const { result: body } = await session.send('Runtime.evaluate', { expression: 'document.body' });
  const { listeners } = await session.send('DOMDebugger.getEventListeners', {
    depth: -1,
    objectId: body.objectId ?? '',
  });
  const nodeIds = new Set<number>();
  for (const { backendNodeId, type } of listeners) {
    if (backendNodeId == null || !PRESS_EVENT_PATTERN.test(type)) {
      continue;
    }
    nodeIds.add(backendNodeId);
  }
  for (const backendNodeId of nodeIds) {
    const { object } = await session.send('DOM.resolveNode', { backendNodeId });
    await session.send('Runtime.callFunctionOn', {
      functionDeclaration: `function () { this === document.body || this.setAttribute('${LISTENING_ATTRIBUTE_NAME}', ''); }`,
      objectId: object.objectId ?? '',
    });
  }
  await session.detach();
}

function markReactingParts({
  attributeName,
  listeningAttributeName,
  pressedSelectors,
}: PartSearch): void {
  const control = `a[href], area, audio, button, canvas, embed, iframe, input, label, object, option, select, summary, textarea, video, [contenteditable], [${listeningAttributeName}], [role="button"], [role="checkbox"], [role="link"], [role="menuitem"], [role="option"], [role="radio"], [role="slider"], [role="switch"], [role="tab"]`;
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

async function pressOf(page: Page, part: PagePart): Promise<Press | null> {
  await showAround(part);
  const center = await reachableCenter(part);
  if (center == null) {
    return null;
  }
  await page.mouse.move(center.leftInPixels, center.topInPixels);
  await skipMotionAround(part);
  const rest = await part.evaluate(readPart, lookProperties);
  await page.mouse.down();
  await skipMotionAround(part);
  const pressed = await part.evaluate(readPart, lookProperties);
  await page.mouse.move(0, 0);
  await page.mouse.up();
  return {
    hasPointer: rest.hasPointer,
    hasReaction: rest.look !== pressed.look,
    label: partLabel(rest),
  };
}

function readPart(part: HTMLElement, properties: ReadonlyArray<string>): ReactingPart {
  const looks = [[part], [...part.querySelectorAll('*')]].flat().map((element) => {
    const values = ['', '::before', '::after'].map((pseudoElement) => {
      const style = getComputedStyle(element, pseudoElement);
      return properties.map((property) => style.getPropertyValue(property));
    });
    return [element.getBoundingClientRect(), values];
  });
  return {
    classNames: [...part.classList],
    hasPointer: getComputedStyle(part).cursor === 'pointer',
    localName: part.localName,
    look: JSON.stringify(looks),
    text: part.ariaLabel ?? part.textContent,
  };
}

function watchAnswers(): AnswerWatch {
  const changes = new Set<string>();
  const places = new Map<Node, number>();
  const values: string[] = [];
  const addAnswer = (change: string, value = ''): void => {
    changes.add(change);
    values.push(`${change} ${value}`);
  };
  const addChanges = (records: ReadonlyArray<MutationRecord>): void => {
    for (const { attributeName, target, type } of records) {
      const place = places.get(target) ?? places.size;
      places.set(target, place);
      const name = attributeName ?? '';
      const value = target instanceof Element ? target.getAttribute(name) : target.nodeValue;
      addAnswer([type, name, target.nodeName, String(place)].join(' '), value ?? '');
    }
  };
  const observer = new MutationObserver(addChanges);
  const options = { attributes: true, characterData: true, childList: true, subtree: true };
  observer.observe(document, options);
  const navigation: unknown = Reflect.get(globalThis, 'navigation');
  if (navigation instanceof EventTarget) {
    navigation.addEventListener('navigate', (event) => {
      event.preventDefault();
      addAnswer(event.type);
    });
  }
  for (const name of ['fetch', 'open', 'setTimeout'] as const) {
    const watched = new Proxy(globalThis[name], {
      apply: (called, owner, parameters): unknown => {
        values.push(name);
        return name === 'open' ? null : Reflect.apply(called, owner, parameters);
      },
    });
    Reflect.set(globalThis, name, watched);
  }
  const press = (target: Element): string => {
    observer.takeRecords();
    values.length = 0;
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
      target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true }));
    }
    addChanges(observer.takeRecords());
    changes.clear();
    return values.join(', ');
  };
  return { press, takeChanges: () => [...changes] };
}

type AnswerWatch = { press: (target: Element) => string; takeChanges: () => ReadonlyArray<string> };

type PartSearch = {
  attributeName: string;
  listeningAttributeName: string;
  pressedSelectors: ReadonlyArray<string>;
};

type Press = { hasPointer: boolean; hasReaction: boolean; label: string };

type PressAnswers = { atOnce: string; late: ReadonlyArray<string> };

type PressLook = { hasPointer: boolean; look: string };

type ReactingPart = NamedPart & PressLook;

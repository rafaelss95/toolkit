import type { Page } from '@playwright/test';
import type { ClipBox, Ring } from '#source/pages/ring-reach';
import { isRingCut } from '#source/pages/ring-reach';

const CONTROL_SELECTOR =
  'a[href], button, input:not([type="hidden"]), select, summary, textarea, [tabindex="0"]';
const lookProperties = [
  'background-color',
  'background-image',
  'background-position',
  'background-size',
  'border-bottom-color',
  'border-bottom-style',
  'border-bottom-width',
  'border-left-color',
  'border-left-style',
  'border-left-width',
  'border-right-color',
  'border-right-style',
  'border-right-width',
  'border-top-color',
  'border-top-style',
  'border-top-width',
  'box-shadow',
  'color',
  'content',
  'display',
  'filter',
  'opacity',
  'rotate',
  'scale',
  'text-decoration-color',
  'text-decoration-line',
  'text-decoration-style',
  'transform',
  'translate',
  'visibility',
] as const;

export async function focusRingProblems(page: Page): Promise<ReadonlyArray<string>> {
  await page.addStyleTag({
    content: '*, ::before, ::after { animation: none !important; transition: none !important; }',
  });
  await page.keyboard.press('Tab');
  const names = await page.evaluate(controlsWithoutRing, {
    properties: lookProperties,
    selector: CONTROL_SELECTOR,
  });
  const cutNames = new Map<string, string>();
  await page.evaluate(markRingControls, CONTROL_SELECTOR);
  for (const control of await page.locator('[data-toolkit-ring]').elementHandles()) {
    const ring = await control.evaluate(ringOf);
    if (ring == null || cutNames.has(ring.look) || !isRingCut(ring)) {
      continue;
    }
    cutNames.set(ring.look, ring.name);
  }
  return [
    names.map((name) => `${name} looks the same with the keyboard focus, give it an outline`),
    [...cutNames.values()].map(
      (name) =>
        `${name} has its focus ring cut by a box around it, give the box room or move the ring inside`,
    ),
  ].flat();
}

function controlsWithoutRing({ properties, selector }: ControlSearch): ReadonlyArray<string> {
  const nearParentCount = 3;
  const looks = new Set<string>();
  const names: string[] = [];
  const lookOf = (element: Element, pseudoElement: string | null): string => {
    const style = getComputedStyle(element, pseudoElement);
    const hasOutline = style.outlineStyle !== 'none' && style.outlineWidth !== '0px';
    return [
      hasOutline ? style.outline : 'no outline',
      ...properties.map((property) => style.getPropertyValue(property)),
    ].join('|');
  };
  const lookAround = (control: Element): string => {
    let parent = control.parentElement;
    const elements = [
      [...control.querySelectorAll('*')],
      [...(parent?.children ?? [control])],
    ].flat();
    for (let level = 0; level < nearParentCount && parent != null; level += 1) {
      elements.push(parent);
      parent = parent.parentElement;
    }
    return elements
      .flatMap((element) => [null, '::before', '::after'].map((part) => lookOf(element, part)))
      .join('\n');
  };
  for (const control of document.querySelectorAll<HTMLElement>(selector)) {
    const look = pageTools.lookOf(control);
    const isVisible = pageTools.isVisible(control);
    if (looks.has(look) || control.matches(':disabled, [tabindex="-1"]') || !isVisible) {
      continue;
    }
    looks.add(look);
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const before = lookAround(control);
    control.focus({ preventScroll: true });
    if (document.activeElement !== control || lookAround(control) !== before) {
      continue;
    }
    names.push(`<${control.localName}> "${pageTools.nameOf(control)}"`);
  }
  return names;
}

function markRingControls(selector: string): void {
  for (const control of document.querySelectorAll<HTMLElement>(selector)) {
    if (!pageTools.isVisible(control)) {
      continue;
    }
    control.dataset.toolkitRing = '';
  }
}

function ringOf(control: HTMLElement | SVGElement): FocusedRing | null {
  control.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'center' });
  control.blur();
  const restingShadow = getComputedStyle(control).boxShadow;
  control.focus({ preventScroll: true });
  if (document.activeElement !== control) {
    return null;
  }
  const style = getComputedStyle(control);
  const clipBoxes: ClipBox[] = [];
  let isInside = style.position !== 'fixed';
  for (
    let parent = control.parentElement;
    isInside && parent != null && parent !== document.body;
    parent = parent.parentElement
  ) {
    const { overflowX, overflowY, position } = getComputedStyle(parent);
    isInside = position !== 'fixed';
    const { left, top } = parent.getBoundingClientRect();
    clipBoxes.push({
      bottom: top + parent.clientTop + parent.clientHeight,
      isClippedAcross: overflowX !== 'visible',
      isClippedDown: overflowY !== 'visible',
      left: left + parent.clientLeft,
      right: left + parent.clientLeft + parent.clientWidth,
      top: top + parent.clientTop,
    });
  }
  const { bottom, left, right, top } = control.getBoundingClientRect();
  return {
    box: { bottom, left, right, top },
    clipBoxes,
    look: pageTools.lookOf(control),
    name: `<${control.localName}> "${pageTools.nameOf(control)}"`,
    outlineReach:
      style.outlineStyle === 'none'
        ? 0
        : Number(style.outlineWidth.replace('px', '')) +
          Number(style.outlineOffset.replace('px', '')),
    restingShadow,
    shadow: style.boxShadow,
  };
}

type ControlSearch = { properties: ReadonlyArray<string>; selector: string };

type FocusedRing = Ring & RingControl;

type RingControl = { look: string; name: string };

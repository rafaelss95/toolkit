import type { Page } from '@playwright/test';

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
  const cutNames = await page.evaluate(controlsWithCutRing);
  return [
    names.map((name) => `${name} looks the same with the keyboard focus, give it an outline`),
    cutNames.map(
      (name) =>
        `${name} has its focus ring cut by a box around it, give the box room or move the ring inside`,
    ),
  ].flat();
}

function controlsWithCutRing(): ReadonlyArray<string> {
  const toleranceInPixels = 0.5;
  const isCut = (control: HTMLElement): boolean => {
    const style = getComputedStyle(control);
    const reach =
      Number(style.outlineWidth.replace('px', '')) +
      Number(style.outlineOffset.replace('px', '')) -
      toleranceInPixels;
    if (style.outlineStyle === 'none' || reach <= 0) {
      return false;
    }
    const box = control.getBoundingClientRect();
    let isInside = style.position !== 'fixed';
    for (
      let parent = control.parentElement;
      isInside && parent != null && parent !== document.body;
      parent = parent.parentElement
    ) {
      const { overflowX, overflowY, position } = getComputedStyle(parent);
      isInside = position !== 'fixed';
      const scrollsAcross = overflowX === 'auto' || overflowX === 'scroll';
      const scrollsDown = overflowY === 'auto' || overflowY === 'scroll';
      const area = parent.getBoundingClientRect();
      const left = area.left + parent.clientLeft - (scrollsAcross ? parent.scrollLeft : 0);
      const top = area.top + parent.clientTop - (scrollsDown ? parent.scrollTop : 0);
      const right = left + (scrollsAcross ? parent.scrollWidth : parent.clientWidth);
      const bottom = top + (scrollsDown ? parent.scrollHeight : parent.clientHeight);
      const isCutAcross =
        overflowX !== 'visible' && (box.left - reach < left || box.right + reach > right);
      const isCutDown =
        overflowY !== 'visible' && (box.top - reach < top || box.bottom + reach > bottom);
      if (isCutAcross || isCutDown) {
        return true;
      }
    }
    return false;
  };
  const names: string[] = [];
  for (const control of document.querySelectorAll<HTMLElement>('[data-toolkit-focus]')) {
    control.scrollIntoView({ behavior: 'instant', block: 'center', inline: 'center' });
    control.focus({ preventScroll: true });
    if (!isCut(control)) {
      continue;
    }
    const name = (control.ariaLabel ?? control.textContent ?? '').replaceAll(/\s+/gu, ' ').trim();
    names.push(`<${control.localName}> "${name}"`);
  }
  return names;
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
    const look = [control.tagName, ...[...control.classList].toSorted()].join('.');
    const isVisible = control.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    if (looks.has(look) || control.matches(':disabled, [tabindex="-1"]') || !isVisible) {
      continue;
    }
    looks.add(look);
    control.dataset.toolkitFocus = '';
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const before = lookAround(control);
    control.focus({ preventScroll: true });
    if (document.activeElement !== control || lookAround(control) !== before) {
      continue;
    }
    const name = (control.ariaLabel ?? control.textContent ?? '').replaceAll(/\s+/gu, ' ').trim();
    names.push(`<${control.localName}> "${name}"`);
  }
  return names;
}

type ControlSearch = { properties: ReadonlyArray<string>; selector: string };

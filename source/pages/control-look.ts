import type { Page } from '@playwright/test';
import type { PagePart } from '#source/pages/page-point';

const CONTROL_ATTRIBUTE_NAME = 'data-toolkit-control';
const emptyContents = new Set<string>(['none', 'normal']);
const inheritedProperties = ['color', 'fill', 'stroke'] as const;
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

export function changedProperties(before: PartStyle, after: PartStyle): ReadonlyArray<string> {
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

export async function controlLook(control: PagePart): Promise<ControlLook> {
  const look: Record<string, PartLook> = {};
  const { animatedNames, easedNames, parts } = await control.evaluate(readParts, [
    'content',
    ...lookProperties,
  ]);
  for (const { isSeen, name, parentName, styles } of parts) {
    for (const [pseudoElement, { content = '', ...style }] of Object.entries(styles)) {
      const isOfPart = pseudoElement.length === 0;
      look[`${name}${pseudoElement}`] = {
        isSeen: isSeen && (isOfPart || !emptyContents.has(content)),
        parentName: isOfPart ? parentName : name,
        style,
      };
    }
  }
  return { animatedNames, easedNames, look };
}

export function lookChanges(before: Look, after: Look): ReadonlyArray<PartChange> {
  const changes: PartChange[] = [];
  for (const [name, { isSeen, parentName, style }] of Object.entries(after)) {
    const previous = before[name];
    if (previous == null || (!previous.isSeen && !isSeen)) {
      continue;
    }
    const parentChanges = new Set(
      inheritedProperties.map((property) =>
        changeText(property, before[parentName]?.style, after[parentName]?.style),
      ),
    );
    for (const property of changedProperties(previous.style, style)) {
      const isVisible = previous.isSeen || property === 'opacity';
      const isInherited = parentChanges.has(changeText(property, previous.style, style));
      if (isInherited || !isVisible) {
        continue;
      }
      changes.push({ name, property });
    }
  }
  return changes;
}

export async function controlsOfPage(page: Page): Promise<ReadonlyArray<PagePart>> {
  await page.evaluate(markChoices);
  await page.evaluate(markLooks, CONTROL_ATTRIBUTE_NAME);
  await page.evaluate(nameParts, CONTROL_ATTRIBUTE_NAME);
  await page.evaluate(watchAnimations, lookProperties);
  await page.evaluate(watchTransitions);
  const choices = await page.$$(`[${CONTROL_ATTRIBUTE_NAME}][data-toolkit-choice]`);
  const others = await page.$$(`[${CONTROL_ATTRIBUTE_NAME}]:not([data-toolkit-choice])`);
  return [others, choices].flat();
}

function changeText(property: string, before: PartStyle = {}, after: PartStyle = {}): string {
  return [property, before[property], after[property]].join(' ');
}

function markChoices(): void {
  const selector = 'input[type="checkbox"]:enabled, input[type="radio"]:enabled';
  for (const field of document.querySelectorAll<HTMLInputElement>(selector)) {
    for (const label of field.labels ?? []) {
      const state = field.checked ? 'chosen' : 'free';
      label.dataset.toolkitChoice = state;
      label.dataset.toolkitField = [field.type, ...[...field.classList].toSorted()].join('.');
    }
  }
}

function markLooks(attributeName: string): void {
  const selector = 'a[href], button, summary, [data-toolkit-choice], [role="button"], [role="tab"]';
  const controls = [...document.querySelectorAll<HTMLElement>(selector)].toSorted(
    (one, other) =>
      Number(one.dataset.toolkitChoice === 'chosen') -
      Number(other.dataset.toolkitChoice === 'chosen'),
  );
  const looks = new Set<string>();
  for (const control of controls) {
    const { classList, dataset, tagName } = control;
    const look = [tagName, ...[...classList].toSorted(), dataset.toolkitField].join('.');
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
}

function nameParts(attributeName: string): void {
  for (const control of document.querySelectorAll<HTMLElement>(`[${attributeName}]`)) {
    const field = control instanceof HTMLLabelElement ? control.control : null;
    const inner = field == null ? [] : [field, ...control.querySelectorAll<HTMLElement>('*')];
    for (const [index, part] of [control, ...inner].entries()) {
      part.dataset.toolkitPart ??= `${control.getAttribute(attributeName) ?? ''}-${String(index)}`;
    }
  }
}

function readParts(control: HTMLElement, properties: ReadonlyArray<string>): MeasuredControl {
  const { dataset } = document.documentElement;
  const { toolkitAnimated = '', toolkitTransitions = '' } = dataset;
  delete dataset.toolkitTransitions;
  const field = control instanceof HTMLLabelElement ? control.control : null;
  const parts =
    field == null ? [control] : [control, field, ...control.querySelectorAll<HTMLElement>('*')];
  const pseudoElements = field == null ? [''] : ['', '::before', '::after'];
  const styleOf = (part: Element, pseudoElement: string): PartStyle => {
    const style = getComputedStyle(part, pseudoElement);
    return Object.fromEntries(
      properties.map((property) => [property, style.getPropertyValue(property)]),
    );
  };
  const measuredParts = parts.map((part) => {
    const { height, width } = part.getBoundingClientRect();
    return {
      isSeen:
        Math.min(height, width) > 1 &&
        part.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
      name: part.dataset.toolkitPart ?? '',
      parentName: part.parentElement?.dataset.toolkitPart ?? '',
      styles: Object.fromEntries(
        pseudoElements.map((pseudoElement) => [pseudoElement, styleOf(part, pseudoElement)]),
      ),
    };
  });
  return {
    animatedNames: toolkitAnimated.split(' '),
    easedNames: toolkitTransitions.split(' '),
    parts: measuredParts,
  };
}

function watchAnimations(properties: ReadonlyArray<string>): void {
  const names = new Set<string>();
  const remember = (animation: unknown): void => {
    const effect = animation instanceof Animation ? animation.effect : null;
    const part = effect instanceof KeyframeEffect ? effect.target : null;
    const partName =
      part instanceof HTMLElement || part instanceof SVGElement ? part.dataset.toolkitPart : null;
    if (!(effect instanceof KeyframeEffect) || partName == null) {
      return;
    }
    const drivenNames = effect
      .getKeyframes()
      .flatMap((keyframe) =>
        Object.keys(keyframe).map((property) =>
          property.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`),
        ),
      );
    for (const property of properties) {
      if (!drivenNames.some((driven) => `${property}-`.startsWith(`${driven}-`))) {
        continue;
      }
      names.add(`${partName}${effect.pseudoElement ?? ''}/${property}`);
    }
    document.documentElement.dataset.toolkitAnimated = [...names].join(' ');
  };
  const rememberAll = (animations: ReadonlyArray<Animation>): void => {
    for (const animation of animations) {
      if (animation instanceof CSSTransition) {
        continue;
      }
      remember(animation);
    }
  };
  rememberAll(document.getAnimations());
  document.addEventListener('animationstart', () => {
    rememberAll(document.getAnimations());
  });
  const animate: unknown = Reflect.get(Element.prototype, 'animate');
  if (typeof animate !== 'function') {
    return;
  }
  const watched = new Proxy(animate, {
    apply: (called, part, parameters): unknown => {
      const animation: unknown = Reflect.apply(called, part, parameters);
      remember(animation);
      return animation;
    },
  });
  Reflect.set(Element.prototype, 'animate', watched);
}

function watchTransitions(): void {
  const { dataset } = document.documentElement;
  document.addEventListener('transitionrun', ({ propertyName, pseudoElement, target }) => {
    const partName =
      target instanceof HTMLElement || target instanceof SVGElement
        ? target.dataset.toolkitPart
        : null;
    if (partName != null) {
      dataset.toolkitTransitions = `${dataset.toolkitTransitions ?? ''} ${partName}${pseudoElement}/${propertyName}`;
    }
  });
}

type AnswerNames = { animatedNames: ReadonlyArray<string>; easedNames: ReadonlyArray<string> };

type ControlLook = AnswerNames & SeenLook;

export type Look = Readonly<Record<string, PartLook>>;

type MeasuredControl = AnswerNames & MeasuredParts;

type MeasuredPart = {
  isSeen: boolean;
  name: string;
  parentName: string;
  styles: Readonly<Record<string, PartStyle>>;
};

type MeasuredParts = { parts: ReadonlyArray<MeasuredPart> };

type PartChange = { name: string; property: string };

type PartLook = { isSeen: boolean; parentName: string; style: PartStyle };

type PartStyle = Readonly<Record<string, string>>;

type SeenLook = { look: Look };

import type { Page } from '@playwright/test';
import type { PagePart } from '#source/pages/page-point';
import { numberOrNull } from '#helpers/parsed-number.js';

const CAPITAL_LETTER_PATTERN = /[A-Z]/gu;
const CONTROL_ATTRIBUTE_NAME = 'data-toolkit-control';
const emptyContents = new Set<string>(['none', 'normal']);
const inheritedProperties = ['color', 'fill', 'stroke'] as const;
const SURFACE_SHARE = 0.5;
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
const sizeProperties = ['height', 'width'] as const;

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
  const { animatedNames, parts, ...answers } = await control.evaluate(
    readParts,
    ['content', lookProperties, sizeProperties].flat(),
  );
  for (const { isSeen, name, parentName, styles } of parts) {
    for (const [pseudoElement, measured] of Object.entries(styles)) {
      const { content = '', height = '', width = '', ...style } = measured;
      const isOfPart = pseudoElement.length === 0;
      look[`${name}${pseudoElement}`] = {
        isSeen: isSeen && (isOfPart || !emptyContents.has(content)),
        isSurface: isOfPart || isOnMostOf({ height, width }, styles['']),
        parentName: isOfPart ? parentName : name,
        style,
      };
    }
  }
  return {
    ...answers,
    animatedNames: animatedNames.map((name) =>
      name.replaceAll(CAPITAL_LETTER_PATTERN, (letter) => `-${letter.toLowerCase()}`),
    ),
    look,
  };
}

export function isDriven({ name, property }: PartChange, names: ReadonlyArray<string>): boolean {
  const words = property.split('-');
  return words.some((_word, index) =>
    names.includes(`${name}/${words.slice(0, index + 1).join('-')}`),
  );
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
  await page.evaluate(watchAnimations);
  await page.evaluate(watchTransitions);
  const choices = await page.$$(`[${CONTROL_ATTRIBUTE_NAME}][data-toolkit-choice]`);
  const others = await page.$$(`[${CONTROL_ATTRIBUTE_NAME}]:not([data-toolkit-choice])`);
  return [others, choices].flat();
}

function changeText(property: string, before: PartStyle = {}, after: PartStyle = {}): string {
  return [property, before[property], after[property]].join(' ');
}

function isOnMostOf(drawn: PartStyle, part: PartStyle = {}): boolean {
  return sizeProperties.every((side) => {
    const drawnSize = sizeOf(drawn[side]);
    const partSize = sizeOf(part[side]);
    return drawnSize != null && partSize != null && drawnSize >= partSize * SURFACE_SHARE;
  });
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
  const controls = [...document.querySelectorAll<HTMLElement>(`[${attributeName}]`)];
  for (const control of controls) {
    control.dataset.toolkitPart = `${control.getAttribute(attributeName) ?? ''}-0`;
  }
  for (const control of controls) {
    const field = control instanceof HTMLLabelElement ? control.control : null;
    const inner = field == null ? [] : [field, ...control.querySelectorAll<HTMLElement>('*')];
    for (const [index, part] of inner.entries()) {
      part.dataset.toolkitPart ??= `${control.getAttribute(attributeName) ?? ''}-${String(index + 1)}`;
    }
  }
}

function readParts(control: HTMLElement, properties: ReadonlyArray<string>): MeasuredControl {
  const { dataset } = document.documentElement;
  const { toolkitAnimated = '', toolkitMotions = '', toolkitTransitions = '' } = dataset;
  delete dataset.toolkitMotions;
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
    hasNewMotion: measuredParts.some(({ name }) => toolkitMotions.split(' ').includes(name)),
    parts: measuredParts,
  };
}

function sizeOf(length = ''): number | null {
  return numberOrNull(length.replace('px', ''));
}

function watchAnimations(): void {
  const { dataset } = document.documentElement;
  const names = new Set<string>();
  const remember = (animation: unknown): void => {
    const effect = animation instanceof Animation ? animation.effect : null;
    const target = effect instanceof KeyframeEffect ? effect.target : null;
    const isElement = target instanceof HTMLElement || target instanceof SVGElement;
    const name = isElement ? target.dataset.toolkitPart : null;
    if (name == null || !(effect instanceof KeyframeEffect)) {
      return;
    }
    if (animation instanceof CSSAnimation || name.endsWith('-0')) {
      dataset.toolkitMotions = [dataset.toolkitMotions, name].join(' ');
    }
    for (const property of effect.getKeyframes().flatMap((keyframe) => Object.keys(keyframe))) {
      names.add([name, effect.pseudoElement, '/', property].join(''));
    }
    dataset.toolkitAnimated = [...names].join(' ');
  };
  for (const animation of document.getAnimations()) {
    if (animation instanceof CSSTransition) {
      continue;
    }
    remember(animation);
  }
  document.addEventListener('animationstart', ({ animationName, pseudoElement, target }) => {
    const started = document.getAnimations().find((animation) => {
      const isNamed =
        animation instanceof CSSAnimation && animation.animationName === animationName;
      const effect = animation.effect instanceof KeyframeEffect ? animation.effect : null;
      return isNamed && effect?.target === target && (effect.pseudoElement ?? '') === pseudoElement;
    });
    remember(started);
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

type Answers = {
  animatedNames: ReadonlyArray<string>;
  easedNames: ReadonlyArray<string>;
  hasNewMotion: boolean;
};

type ControlLook = Answers & SeenLook;

export type Look = Readonly<Record<string, PartLook>>;

type MeasuredControl = Answers & MeasuredParts;

type MeasuredPart = {
  isSeen: boolean;
  name: string;
  parentName: string;
  styles: Readonly<Record<string, PartStyle>>;
};

type MeasuredParts = { parts: ReadonlyArray<MeasuredPart> };

export type PartChange = { name: string; property: string };

type PartLook = { isSeen: boolean; isSurface: boolean; parentName: string; style: PartStyle };

type PartStyle = Readonly<Record<string, string>>;

type SeenLook = { look: Look };

import type { Locator, Page } from '@playwright/test';
import { MissingCanvasError } from '#source/errors/missing-canvas-error';
import { contrastRatio } from '#source/pages/contrast-ratio';
import { skipMotion } from '#source/pages/skip-motion';

const CHANNEL_LIMIT_NUMBER = 255;
const READABLE_CONTRAST_RATIO = 3;
const STEP_COUNT = 16;
const paperChannels = [
  CHANNEL_LIMIT_NUMBER,
  CHANNEL_LIMIT_NUMBER,
  CHANNEL_LIMIT_NUMBER,
  1,
] as const;
const switchLimits = { lateRoundCount: 3, maximumRoundCount: 60 } as const;
const switchedProperties = ['background-color', 'color'] as const;

export async function switchBlinks(page: Page, toggle: Locator): Promise<ReadonlyArray<TextBlink>> {
  const texts = await page.evaluateHandle(distinctTexts);
  const moments = [await texts.evaluate(readLooks)];
  const hold = await page.evaluateHandle(holdTransitions, switchedProperties);
  await toggle.evaluate(pressToggle, { ...switchLimits, hold, texts });
  moments.push(await texts.evaluate(readLooks));
  for (let stepNumber = 1; stepNumber <= STEP_COUNT; stepNumber += 1) {
    const hasTransitions = await hold.evaluate(moveHold, stepNumber / STEP_COUNT);
    if (!hasTransitions) {
      break;
    }
    moments.push(await texts.evaluate(readLooks));
  }
  const chains = await texts.evaluate(readChains, hold);
  await hold.evaluate(({ release }) => release());
  await skipMotion(page);
  moments.push(await texts.evaluate(readLooks));
  const channels = await colorChannels(page, moments.flat());
  return chains.flatMap(({ links, text }, index) => {
    const contrast = hiddenContrast(
      moments.map((looks) => contrastOf(looks[index] ?? null, channels)),
    );
    return contrast == null ? [] : [{ cause: causeOf(links), contrast, text }];
  });
}

export function causeOf(links: ReadonlyArray<ChainLink>): string {
  const causes: string[] = [];
  let isInherited = true;
  let isInSurface = true;
  for (const [index, { color, isOpaque, name, properties }] of links.entries()) {
    const watched: Readonly<Record<string, boolean>> = {
      'background-color': isInSurface,
      color: isInherited,
    };
    const found = properties.filter((property) => watched[property] ?? true);
    if (found.length > 0) {
      causes.push(`${name} (${found.join(', ')})`);
    }
    isInherited &&= !properties.includes('color') && links[index + 1]?.color === color;
    isInSurface &&= !isOpaque;
  }
  return causes.join(' and ');
}

export function hiddenContrast(contrasts: ReadonlyArray<number | null>): number | null {
  const known = contrasts.filter((contrast) => contrast != null);
  const [first = 0] = known;
  const lowest = Math.min(...known);
  const isReadable = Math.min(first, known.at(-1) ?? 0) >= READABLE_CONTRAST_RATIO;
  return known.length === contrasts.length && isReadable && lowest < READABLE_CONTRAST_RATIO
    ? lowest
    : null;
}

function blend(
  topChannels: ReadonlyArray<number>,
  surfaceChannels: ReadonlyArray<number>,
): ReadonlyArray<number> {
  const [red = 0, green = 0, blue = 0, alpha = 1] = topChannels;
  return [red, green, blue].map(
    (value, index) => value * alpha + (surfaceChannels[index] ?? 0) * (1 - alpha),
  );
}

async function colorChannels(
  page: Page,
  looks: ReadonlyArray<TextLook | null>,
): Promise<ColorChannels> {
  const colors = new Set(
    looks.flatMap((look) => (look == null ? [] : [look.color, ...look.layerColors])),
  );
  const channels = await page.evaluate(readChannels, [...colors]);
  if (channels == null) {
    throw new MissingCanvasError();
  }
  return new Map(channels);
}

function contrastOf(look: TextLook | null, channels: ColorChannels): number | null {
  if (look == null) {
    return null;
  }
  let surfaceChannels: ReadonlyArray<number> = paperChannels;
  for (const color of look.layerColors.toReversed()) {
    surfaceChannels = blend(channels.get(color) ?? paperChannels, surfaceChannels);
  }
  return contrastRatio(
    blend(channels.get(look.color) ?? paperChannels, surfaceChannels),
    surfaceChannels,
  );
}

function holdTransitions(properties: ReadonlyArray<string>): TransitionHold {
  const running = new Set(document.getAnimations());
  const starts = new Map<CSSTransition, number>();
  let clock = 0;
  let duration = 0;
  let isOver = false;
  const catchNew = (): void => {
    for (const animation of isOver ? [] : document.getAnimations()) {
      const { effect } = animation;
      const isColorTransition =
        animation instanceof CSSTransition &&
        (properties.includes(animation.transitionProperty) ||
          animation.transitionProperty.startsWith('--'));
      if (
        !isColorTransition ||
        !(effect instanceof KeyframeEffect && effect.pseudoElement == null) ||
        running.has(animation)
      ) {
        continue;
      }
      running.add(animation);
      animation.pause();
      animation.currentTime = 0;
      starts.set(animation, clock);
      duration = Math.max(duration, clock + Number(effect.getComputedTiming().endTime));
    }
  };
  const moveTo = (ratio: number): boolean => {
    clock = Math.max(clock, duration * ratio);
    for (const [transition, start] of starts) {
      if (transition.playState === 'idle') {
        continue;
      }
      transition.currentTime = clock - start;
    }
    catchNew();
    return duration > 0;
  };
  const release = (): void => {
    isOver = true;
    for (const transition of starts.keys()) {
      if (transition.playState === 'idle') {
        continue;
      }
      transition.finish();
    }
  };
  new MutationObserver(catchNew).observe(document, { attributes: true, subtree: true });
  return { catchNew, moveTo, release, starts };
}

function distinctTexts(): ReadonlyArray<Element> {
  const minimumSizeInPixels = 2;
  const texts = new Map<string, Element>();
  for (const element of document.querySelectorAll('body *')) {
    const { height, width } = element.getBoundingClientRect();
    const hasText = [...element.childNodes].some(
      (node) => node instanceof Text && node.data.trim().length > 0,
    );
    if (
      !(hasText && element instanceof HTMLElement) ||
      Math.min(height, width) < minimumSizeInPixels ||
      !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ) {
      continue;
    }
    let surface: Element | null = element;
    while (surface != null && /^rgba|\//u.test(getComputedStyle(surface).backgroundColor)) {
      surface = surface.parentElement;
    }
    const { backgroundColor } = getComputedStyle(surface ?? document.documentElement);
    const { color } = getComputedStyle(element);
    const look = [element.localName, element.className, color, backgroundColor].join(' ');
    if (!texts.has(look)) {
      texts.set(look, element);
    }
  }
  return [...texts.values()];
}

function moveHold({ moveTo }: TransitionHold, ratio: number): boolean {
  return moveTo(ratio);
}

async function pressToggle(
  toggle: Element,
  { hold, lateRoundCount, maximumRoundCount, texts }: SwitchPress,
): Promise<void> {
  const painted = new Set<Element>();
  for (const text of texts) {
    let element: Element | null = text;
    while (element != null) {
      painted.add(element);
      element = element.parentElement;
    }
  }
  const readColors = (): string =>
    Array.from(painted, (element) => {
      const { backgroundColor, color } = getComputedStyle(element);
      return `${backgroundColor} ${color}`;
    }).join(' ');
  const before = readColors();
  if (toggle instanceof HTMLElement) {
    toggle.click();
  }
  hold.catchNew();
  let changedRoundCount = 0;
  for (
    let roundCount = 0;
    roundCount < maximumRoundCount && changedRoundCount < lateRoundCount;
    roundCount += 1
  ) {
    await new Promise((resolve) => {
      requestAnimationFrame(resolve);
    });
    hold.catchNew();
    changedRoundCount += hold.starts.size > 0 || readColors() !== before ? 1 : 0;
  }
}

function readChains(
  texts: ReadonlyArray<Element>,
  { starts }: TransitionHold,
): ReadonlyArray<TextChain> {
  const owned = Map.groupBy(starts.keys(), ({ effect }) =>
    effect instanceof KeyframeEffect ? effect.target : null,
  );
  return texts.map((text) => {
    const links: ChainLink[] = [];
    let element: Element | null = text;
    while (element != null) {
      const { backgroundColor, color } = getComputedStyle(element);
      const className = [...element.classList].find((name) => !name.startsWith('astro-'));
      const properties = new Set(
        owned.get(element)?.map(({ transitionProperty }) => transitionProperty),
      );
      links.push({
        color,
        isOpaque: !/^rgba|\//u.test(backgroundColor),
        name: className == null ? element.localName : `.${className}`,
        properties: [...properties].toSorted(),
      });
      element = element.parentElement;
    }
    return { links, text: text.textContent.replaceAll(/\s+/gu, ' ').trim() };
  });
}

function readChannels(
  colors: ReadonlyArray<string>,
): ReadonlyArray<readonly [string, ReadonlyArray<number>]> | null {
  const opaqueAlpha = 255;
  const context = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  if (context == null) {
    return null;
  }
  return colors.map((color) => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = color;
    context.fillRect(0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(0, 0, 1, 1).data;
    return [color, [red, green, blue, alpha / opaqueAlpha]] as const;
  });
}

function readLooks(texts: ReadonlyArray<Element>): ReadonlyArray<TextLook | null> {
  const paper = document.createElement('i');
  paper.style.backgroundColor = 'Canvas';
  document.documentElement.append(paper);
  const { backgroundColor: paperColor } = getComputedStyle(paper);
  paper.remove();
  return texts.map((text) => {
    if (!text.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
      return null;
    }
    const layerColors: string[] = [];
    let element: Element | null = text;
    while (element != null) {
      const { backgroundColor, backgroundImage } = getComputedStyle(element);
      if (backgroundImage !== 'none') {
        return null;
      }
      layerColors.push(backgroundColor);
      element = /^rgba|\//u.test(backgroundColor) ? element.parentElement : null;
    }
    layerColors.push(paperColor);
    return { color: getComputedStyle(text).color, layerColors };
  });
}

export type ChainLink = {
  color: string;
  isOpaque: boolean;
  name: string;
  properties: ReadonlyArray<string>;
};

type ColorChannels = ReadonlyMap<string, ReadonlyArray<number>>;

type SwitchPress = {
  hold: TransitionHold;
  lateRoundCount: number;
  maximumRoundCount: number;
  texts: ReadonlyArray<Element>;
};

export type TextBlink = { cause: string; contrast: number; text: string };

type TextChain = { links: ReadonlyArray<ChainLink>; text: string };

type TextLook = { color: string; layerColors: ReadonlyArray<string> };

type TransitionHold = {
  catchNew: () => void;
  moveTo: (ratio: number) => boolean;
  release: () => void;
  starts: ReadonlyMap<CSSTransition, number>;
};

import type { Locator, Page } from '@playwright/test';
import type { LetterBackground, TextInk } from '#source/pages/contrast-ratio';
import { MissingCanvasError } from '#source/errors/missing-canvas-error';
import { weakLetterShare } from '#source/pages/contrast-ratio';

const HIDDEN_INK = 'transparent';
const LARGE_TEXT_CONTRAST_RATIO = 3;
const MARKER_INK = 'rgb(255 0 255)';
const MAXIMUM_WEAK_SHARE_RATIO = 0.02;
const MEASURED_ATTRIBUTE_NAME = 'data-toolkit-measured';
const OVERLAY_ATTRIBUTE_NAME = 'data-toolkit-overlay';
const PERCENT_PER_SHARE = 100;
const TEXT_CONTRAST_RATIO = 4.5;

export async function contrastProblem(page: Page, selector: string): Promise<string | null> {
  const text = page.locator(selector).first();
  if (!(await text.isVisible())) {
    return null;
  }
  await text.scrollIntoViewIfNeeded();
  const look = await text.evaluate(readLook);
  if (look == null) {
    throw new MissingCanvasError();
  }
  const { ink, isLarge } = look;
  if (ink.alpha === 0) {
    return null;
  }
  await text.evaluate(markOverlays, OVERLAY_ATTRIBUTE_NAME);
  await text.evaluate(markIconsBeside, OVERLAY_ATTRIBUTE_NAME);
  const requiredRatio = isLarge ? LARGE_TEXT_CONTRAST_RATIO : TEXT_CONTRAST_RATIO;
  const marked = await paintedLetters(text, MARKER_INK);
  const hidden = await paintedLetters(text, HIDDEN_INK);
  const backgrounds = await page.evaluate(letterBackgrounds, { hidden, marked });
  const weakShare = weakLetterShare(backgrounds, ink, requiredRatio);
  return weakShare > MAXIMUM_WEAK_SHARE_RATIO
    ? `${selector} has ${String(Math.round(weakShare * PERCENT_PER_SHARE))}% of its letters under a contrast of ${String(requiredRatio)} with the picture behind them`
    : null;
}

async function paintedLetters(text: Locator, letterInk: string): Promise<string> {
  await text.evaluate((element, name) => {
    element.setAttribute(name, '');
  }, MEASURED_ATTRIBUTE_NAME);
  const image = await text.screenshot({
    animations: 'disabled',
    style: `[${MEASURED_ATTRIBUTE_NAME}] { color: ${letterInk} !important; transition: none !important; } [${OVERLAY_ATTRIBUTE_NAME}] { visibility: hidden !important; }`,
  });
  await text.evaluate((element, name) => {
    element.removeAttribute(name);
  }, MEASURED_ATTRIBUTE_NAME);
  return `data:image/png;base64,${image.toString('base64')}`;
}

function markIconsBeside(text: Element, name: string): void {
  const sideCount = 2;
  const lines: DOMRect[] = [];
  const walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT);
  while (walker.nextNode() != null) {
    const letters = document.createRange();
    letters.selectNodeContents(walker.currentNode);
    lines.push(...letters.getClientRects());
  }
  for (const icon of text.querySelectorAll('svg')) {
    const box = icon.getBoundingClientRect();
    let holder: Element = icon;
    while (holder !== text && getComputedStyle(holder).position !== 'absolute') {
      holder = holder.parentElement ?? text;
    }
    const isInLine = holder === text;
    const isBehind = lines.some(({ bottom, height, left, right, top }) => {
      const sharedHeight = Math.min(bottom, box.bottom) - Math.max(top, box.top);
      const allowedHeight = isInLine ? height / sideCount : 0;
      return left < box.right && right > box.left && sharedHeight > allowedHeight;
    });
    icon.toggleAttribute(name, !isBehind);
  }
}

function markOverlays(text: Element, name: string): void {
  const sideCount = 2;
  const pointerStyle = document.createElement('style');
  pointerStyle.textContent = '* { pointer-events: auto !important; }';
  document.head.append(pointerStyle);
  const letters = document.createRange();
  letters.selectNodeContents(text);
  const lines = [[...letters.getClientRects()], [...text.getClientRects()]].flat();
  for (const element of document.querySelectorAll('body *')) {
    element.removeAttribute(name);
    const isFloating = ['fixed', 'sticky'].includes(getComputedStyle(element).position);
    if (!isFloating || element.contains(text)) {
      continue;
    }
    const layer = element.getBoundingClientRect();
    const coveredLines = lines.filter(
      ({ bottom, left, right, top }) =>
        left < layer.right && right > layer.left && top < layer.bottom && bottom > layer.top,
    );
    const isOnTop = coveredLines.some(({ bottom, left, right, top }) => {
      const stack = document.elementsFromPoint(
        (Math.max(left, layer.left) + Math.min(right, layer.right)) / sideCount,
        (Math.max(top, layer.top) + Math.min(bottom, layer.bottom)) / sideCount,
      );
      const layerIndex = stack.findIndex((item) => element.contains(item));
      const textIndex = stack.findIndex((item) => item.contains(text) || text.contains(item));
      return layerIndex !== -1 && layerIndex < textIndex;
    });
    element.toggleAttribute(name, coveredLines.length === 0 || isOnTop);
  }
  pointerStyle.remove();
}

function readLook(element: Element): TextLook | null {
  const boldWeight = 700;
  const largeSizes = { bold: 18.66, regular: 24 };
  const opaqueAlpha = 255;
  const { color, fontSize, fontWeight } = getComputedStyle(element);
  const context = new OffscreenCanvas(1, 1).getContext('2d');
  if (context == null) {
    return null;
  }
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0, alpha = 0] = context.getImageData(0, 0, 1, 1).data;
  let opacity = alpha / opaqueAlpha;
  let ancestor: Element | null = element;
  while (ancestor != null) {
    opacity *= Number(getComputedStyle(ancestor).opacity);
    ancestor = ancestor.parentElement;
  }
  const isBold = Number(fontWeight) >= boldWeight;
  return {
    ink: { alpha: opacity, channels: [red, green, blue] },
    isLarge: Number(fontSize.replace('px', '')) >= (isBold ? largeSizes.bold : largeSizes.regular),
  };
}

async function letterBackgrounds({
  hidden,
  marked,
}: LetterImages): Promise<ReadonlyArray<LetterBackground>> {
  const channelCount = 4;
  const fullChannel = 255;
  const marker = [fullChannel, 0, fullChannel];
  const visibleDifference = 24;
  const { data: hiddenPixels } = await pageTools.pixelsOf(await fetch(hidden));
  const { data: markedPixels } = await pageTools.pixelsOf(await fetch(marked));
  const pixelCounts = new Map<string, number>();
  for (let offset = 0; offset < hiddenPixels.length; offset += channelCount) {
    const [red = 0, green = 0, blue = 0] = hiddenPixels.slice(offset, offset + channelCount);
    const channels = [red, green, blue];
    const differences = channels.map((value, index) =>
      Math.abs(value - (markedPixels[offset + index] ?? 0)),
    );
    const difference = Math.max(...differences);
    if (difference <= visibleDifference) {
      continue;
    }
    const fullDifference = Math.max(
      ...channels.map((value, index) => Math.abs(value - (marker[index] ?? 0))),
    );
    const key = channels.join(',');
    pixelCounts.set(key, (pixelCounts.get(key) ?? 0) + difference / fullDifference);
  }
  return Array.from(pixelCounts, ([key, pixelCount]) => ({
    channels: key.split(',').map(Number),
    pixelCount,
  }));
}

type LetterImages = { hidden: string; marked: string };

type TextLook = { ink: TextInk; isLarge: boolean };

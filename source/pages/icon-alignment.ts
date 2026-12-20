import type { Page } from '@playwright/test';

const TOLERANCE_IN_PIXELS = 0.5;

export async function iconAlignmentProblems(page: Page): Promise<ReadonlyArray<string>> {
  const icons = await page.evaluate(iconDistances);
  const problems: string[] = [];
  for (const { distanceInPixels, text } of icons) {
    if (Math.abs(distanceInPixels) <= TOLERANCE_IN_PIXELS) {
      continue;
    }
    const side = distanceInPixels > 0 ? 'below' : 'above';
    const distance = Math.abs(distanceInPixels).toFixed(1);
    problems.push(`the icon beside "${text}" ends ${distance} pixels ${side} the line of the text`);
  }
  return problems;
}

function iconDistances(): ReadonlyArray<IconDistance> {
  const hiddenSelector = 'clipPath, defs, marker, mask, pattern, symbol';
  const shapeSelector = 'circle, ellipse, line, path, polygon, polyline, rect, use';
  const sideCount = 2;
  const bottomOf = (shape: SVGGraphicsElement): number => {
    const matrix = shape.getScreenCTM() ?? new DOMMatrix();
    const { height, width, x: left, y: top } = shape.getBBox();
    const { stroke, strokeWidth } = getComputedStyle(shape);
    const strokeSize = stroke === 'none' ? 0 : Number(strokeWidth.replace('px', ''));
    const corners = [
      new DOMPoint(left, top),
      new DOMPoint(left + width, top),
      new DOMPoint(left, top + height),
      new DOMPoint(left + width, top + height),
    ];
    return (
      Math.max(...corners.map((corner) => corner.matrixTransform(matrix).y)) +
      (Math.hypot(matrix.b, matrix.d) * strokeSize) / sideCount
    );
  };
  const bottomsOf = (icon: SVGSVGElement | null): ReadonlyArray<number> => {
    const bottoms: number[] = [];
    for (const shape of icon?.querySelectorAll<SVGGraphicsElement>(shapeSelector) ?? []) {
      if (shape.closest(hiddenSelector) != null) {
        continue;
      }
      bottoms.push(bottomOf(shape));
    }
    return bottoms;
  };
  const found: IconDistance[] = [];
  for (const element of document.querySelectorAll('[data-part="text-with-icon"]')) {
    const bottoms = bottomsOf(element.querySelector('svg'));
    const text = element.lastElementChild;
    if (text == null || bottoms.length === 0 || !element.checkVisibility()) {
      continue;
    }
    const line = document.createElement('span');
    line.style.display = 'inline-block';
    text.prepend(line);
    const { bottom } = line.getBoundingClientRect();
    line.remove();
    found.push({
      distanceInPixels: Math.max(...bottoms) - bottom,
      text: text.textContent?.trim() ?? '',
    });
  }
  return found;
}

type IconDistance = { distanceInPixels: number; text: string };

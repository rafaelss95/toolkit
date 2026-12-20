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
  const sideCount = 2;
  const found: IconDistance[] = [];
  for (const element of document.querySelectorAll('[data-part="text-with-icon"]')) {
    const icon = element.querySelector('svg');
    const matrix = icon?.getScreenCTM();
    const text = element.lastElementChild;
    if (icon == null || matrix == null || text == null || !element.checkVisibility()) {
      continue;
    }
    const ends = Array.from(
      icon.querySelectorAll<SVGGeometryElement>(
        'circle, ellipse, line, path, polygon, polyline, rect',
      ),
      (shape) => {
        const drawing = shape.getBBox();
        const { stroke, strokeWidth } = getComputedStyle(shape);
        const strokeSize = stroke === 'none' ? 0 : Number(strokeWidth.replace('px', ''));
        return drawing.y + drawing.height + strokeSize / sideCount;
      },
    );
    const line = document.createElement('span');
    line.style.display = 'inline-block';
    text.prepend(line);
    const { bottom } = line.getBoundingClientRect();
    line.remove();
    found.push({
      distanceInPixels: matrix.f + matrix.d * Math.max(...ends) - bottom,
      text: text.textContent?.trim() ?? '',
    });
  }
  return found;
}

type IconDistance = { distanceInPixels: number; text: string };

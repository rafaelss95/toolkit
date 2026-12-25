import type { Page } from '@playwright/test';
import { drawingBoxes } from '#source/pages/drawing-box';

const TOLERANCE_IN_PIXELS = 0.5;

export async function iconAlignmentProblems(page: Page): Promise<ReadonlyArray<string>> {
  const icons = await page.evaluate(textsWithIcon);
  const drawings = await page.evaluate(drawingBoxes);
  const problems: string[] = [];
  for (const { drawingIndex, lineInPixels, text } of icons) {
    const drawing = drawings[drawingIndex] ?? null;
    const distanceInPixels = drawing == null ? 0 : drawing.bottom - lineInPixels;
    if (Math.abs(distanceInPixels) <= TOLERANCE_IN_PIXELS) {
      continue;
    }
    const side = distanceInPixels > 0 ? 'below' : 'above';
    const distance = Math.abs(distanceInPixels).toFixed(1);
    problems.push(`the icon beside "${text}" ends ${distance} pixels ${side} the line of the text`);
  }
  return problems;
}

function textsWithIcon(): ReadonlyArray<TextWithIcon> {
  const drawings = [...document.querySelectorAll('svg')];
  const found: TextWithIcon[] = [];
  for (const element of document.querySelectorAll('[data-part="text-with-icon"]')) {
    const text = element.lastElementChild;
    if (text == null || !element.checkVisibility()) {
      continue;
    }
    const line = document.createElement('span');
    line.style.display = 'inline-block';
    text.prepend(line);
    const { bottom } = line.getBoundingClientRect();
    line.remove();
    found.push({
      drawingIndex: drawings.findIndex(
        (drawing) =>
          element.contains(drawing) &&
          drawing.checkVisibility({ opacityProperty: true, visibilityProperty: true }),
      ),
      lineInPixels: bottom,
      text: text.textContent?.trim() ?? '',
    });
  }
  return found;
}

type TextWithIcon = { drawingIndex: number; lineInPixels: number; text: string };

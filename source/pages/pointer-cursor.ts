import type { Page } from '@playwright/test';
import type { ControlPoint, PagePart } from '#source/pages/control-points';
import { controlLabel, controlPoints, partLabel } from '#source/pages/control-points';
import { settle } from '#source/pages/page-scroll';

const CONTROL_SELECTOR =
  'a[href], button, input[type="button"], input[type="checkbox"], input[type="image"], input[type="radio"], input[type="reset"], input[type="submit"], label, select, summary, [role="button"], [role="checkbox"], [role="menuitem"], [role="radio"], [role="switch"], [role="tab"]';
const silentCursors = new Set<string>(['auto', 'default', 'not-allowed', 'text']);

export async function pointerCursorProblems(page: Page): Promise<ReadonlyArray<string>> {
  await settle(page);
  const looks = new Set<string>();
  const problems: string[] = [];
  for (const control of await page.locator(CONTROL_SELECTOR).all()) {
    const look = await control.evaluate(clickableLook);
    if (look == null) {
      continue;
    }
    const points = await controlPoints(control);
    for (const { cursor: restCursor, ...part } of await control.evaluate(touchedParts, points)) {
      const kind = [look, partLabel(part), restCursor].join(' ');
      if (!silentCursors.has(restCursor) || looks.has(kind)) {
        continue;
      }
      await page.mouse.move(part.leftInPixels, part.topInPixels);
      const [{ cursor } = { cursor: restCursor }] = await control.evaluate(touchedParts, [part]);
      if (!silentCursors.has(cursor)) {
        continue;
      }
      looks.add(kind);
      problems.push(
        `${await controlLabel(control)} answers a click and shows cursor: ${cursor} over ${partLabel(part)}, give that part cursor: pointer`,
      );
    }
  }
  return problems;
}

function clickableLook(control: HTMLElement): string | null {
  const choiceSelector = '[type="checkbox"], [type="file"], [type="radio"]';
  const currentSelector = '[aria-current]:not([aria-current="false"]), [aria-selected="true"]';
  const isLabel = control instanceof HTMLLabelElement;
  const field = isLabel ? control.control : control;
  const isOfText = isLabel && field?.matches(choiceSelector) !== true;
  if (
    isOfText ||
    control.matches(`label :is(${choiceSelector}), ${currentSelector}`) ||
    field?.matches(':disabled, [aria-disabled="true"]') === true
  ) {
    return null;
  }
  return [control.localName, ...[...control.classList].toSorted()].join('.');
}

function touchedParts(
  control: HTMLElement,
  points: ReadonlyArray<ControlPoint>,
): ReadonlyArray<TouchedPart> {
  const innerSelector =
    'a[href], button, label, select, summary, [role="button"], [role="checkbox"], [role="link"], [role="menuitem"], [role="radio"], [role="switch"], [role="tab"]';
  const textFieldSelector =
    'input:not([type="button"], [type="checkbox"], [type="image"], [type="radio"], [type="reset"], [type="submit"]), textarea, [contenteditable]';
  const field = control instanceof HTMLLabelElement ? control.control : null;
  const parts = new Map<Element, ControlPoint>();
  for (const point of points) {
    const hit = document.elementFromPoint(point.leftInPixels, point.topInPixels);
    if (hit == null || hit.closest(textFieldSelector) != null || parts.has(hit)) {
      continue;
    }
    const inner = hit.closest(innerSelector);
    const isOfInnerControl = inner !== control && control.contains(inner);
    if (hit === field || (control.contains(hit) && !isOfInnerControl)) {
      parts.set(hit, point);
    }
  }
  return Array.from(parts, ([part, point]) => ({
    ...point,
    classNames: [...part.classList],
    cursor: getComputedStyle(part).cursor,
    localName: part.localName,
  }));
}

type PartCursor = { cursor: string };

type TouchedPart = ControlPoint & PagePart & PartCursor;

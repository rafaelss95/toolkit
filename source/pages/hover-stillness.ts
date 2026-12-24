import type { Page } from '@playwright/test';
import type { HoverState, Neighbor } from '#source/pages/hover-state';
import type { PagePart, PagePoint } from '#source/pages/page-point';
import { edgePoints, hoverParts, hoverState, lostEdges } from '#source/pages/hover-state';
import { showAround, stopStyledMotion } from '#source/pages/motion-around';
import { reachableCenter } from '#source/pages/page-point';
import { scrollMain } from '#source/pages/page-scroll';
import { skipMotionAround } from '#source/pages/skip-motion';
import { stateRules } from '#source/pages/state-rules';

const LAYOUT_SHIFT_IN_PIXELS = 3;
const PAGE_END_STEP_RATIO = 1000;
const PAINT_PROPERTY_PATTERN =
  /^(?:animation|background|border-(?:\w+-)?color$|box-shadow$|color$|cursor$|fill$|filter$|opacity$|outline|stroke$|text-decoration|text-shadow$|transition)/u;
const PASSED_STYLE =
  '[data-toolkit-passed], [data-toolkit-passed] * { pointer-events: none !important; }';
const TOLERANCE_IN_PIXELS = 1;

export async function hoverStillnessProblems(page: Page): Promise<ReadonlyArray<string>> {
  await stopStyledMotion(page);
  await page.addStyleTag({ content: PASSED_STYLE });
  const selectors = new Set<string>();
  for (const { properties, selector } of await stateRules(page, ':hover')) {
    if (properties.every((property) => PAINT_PROPERTY_PATTERN.test(property))) {
      continue;
    }
    selectors.add(selector);
  }
  const problems: string[] = [];
  let covered: ReadonlyArray<PagePart> = [];
  for (const stepRatio of [0, PAGE_END_STEP_RATIO]) {
    await page.evaluate(scrollMain, stepRatio);
    await skipMotionAround(await page.locator('body').elementHandle());
    const unreached: PagePart[] = [];
    for (const part of [covered, await hoverParts(page, [...selectors])].flat()) {
      const found = await partProblems(page, part);
      if (found == null) {
        unreached.push(part);
        continue;
      }
      problems.push(...found);
    }
    covered = unreached;
  }
  return problems;
}

async function partProblems(page: Page, part: PagePart): Promise<ReadonlyArray<string> | null> {
  await showAround(part);
  const center = await reachableCenter(part);
  if (center == null) {
    return null;
  }
  const rest = await stateBehindPointer(page, part, center);
  const points = await edgePoints(part);
  await part.evaluate(letPointerPass, false);
  await page.mouse.move(center.leftInPixels + 1, center.topInPixels);
  await skipMotionAround(part);
  const hovered = await hoverState(part);
  const edges = await lostEdges(part, points);
  if (stateProblems(rest, hovered, edges).length === 0) {
    return [];
  }
  await page.mouse.move(0, 0);
  await skipMotionAround(part);
  const away = await hoverState(part);
  const again = await stateBehindPointer(page, part, center);
  await part.evaluate(letPointerPass, false);
  if (isMoved(rest.edges, again.edges)) {
    return [];
  }
  const neighbors: Record<string, Neighbor> = {};
  for (const [key, neighbor] of Object.entries(rest.neighbors)) {
    const { edges: hoveredEdges } = hovered.neighbors[key] ?? neighbor;
    const isSteady = !isMoved(neighbor.edges, again.neighbors[key]?.edges);
    if (isSteady && isMoved(away.neighbors[key]?.edges, hoveredEdges)) {
      neighbors[key] = neighbor;
    }
  }
  return stateProblems({ ...rest, neighbors }, hovered, edges);
}

function isMoved(before: ReadonlyArray<number> = [], after: ReadonlyArray<number> = []): boolean {
  return before.some(
    (edge, index) => Math.abs(edge - (after[index] ?? edge)) > TOLERANCE_IN_PIXELS,
  );
}

function letPointerPass(part: Element, isPassed: boolean): void {
  part.toggleAttribute('data-toolkit-passed', isPassed);
}

function sizeProblems(rest: HoverState, hovered: HoverState): ReadonlyArray<string> {
  const isResized =
    Math.abs(rest.layoutHeightInPixels - hovered.layoutHeightInPixels) > LAYOUT_SHIFT_IN_PIXELS ||
    Math.abs(rest.layoutWidthInPixels - hovered.layoutWidthInPixels) > LAYOUT_SHIFT_IN_PIXELS;
  return isResized
    ? [
        `${rest.label} goes from ${sizeText(rest)} to ${sizeText(hovered)} pixels while it is hovered and lays its content out again, give it the larger size and hide the rest with clip-path`,
      ]
    : [];
}

function sizeText({ layoutHeightInPixels, layoutWidthInPixels }: HoverState): string {
  return `${String(layoutWidthInPixels)}x${String(layoutHeightInPixels)}`;
}

async function stateBehindPointer(
  page: Page,
  part: PagePart,
  { leftInPixels, topInPixels }: PagePoint,
): Promise<HoverState> {
  await part.evaluate(letPointerPass, true);
  await page.mouse.move(leftInPixels, topInPixels);
  await skipMotionAround(part);
  return hoverState(part);
}

function stateProblems(
  rest: HoverState,
  hovered: HoverState,
  edges: ReadonlyArray<string>,
): ReadonlyArray<string> {
  const problems: string[] = [];
  if (edges.length > 0) {
    problems.push(
      `${rest.label} slides out from under a pointer on its edge (${edges.join(', ')}) and flickers, keep that room with a pseudo-element while it is hovered`,
    );
  }
  const names = new Set<string>();
  for (const [key, neighbor] of Object.entries(rest.neighbors)) {
    if (!isMoved(neighbor.edges, hovered.neighbors[key]?.edges)) {
      continue;
    }
    names.add(`"${neighbor.name}"`);
  }
  const [firstName, ...otherNames] = names;
  if (firstName == null) {
    problems.push(...sizeProblems(rest, hovered));
    return problems;
  }
  const others = otherNames.length > 0 ? ` and ${String(otherNames.length)} more` : '';
  problems.push(
    `${rest.label} moves ${firstName}${others} while it is hovered, grow it with clip-path, scale, or translate`,
  );
  return problems;
}

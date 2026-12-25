import type { Locator, Page } from '@playwright/test';
import type { Box } from '#source/pages/dialog-pictures';
import { configuration } from '#source/configuration';
import { dialogAccessibilityProblems } from '#source/pages/accessibility';
import { dialogPhraseProblems } from '#source/pages/broken-phrases';
import { holdPictures, isBrighterThanPage, pictureLooks } from '#source/pages/dialog-pictures';
import {
  dialogSelectors,
  noteTarget,
  pressTarget,
  reload,
  targetTrigger,
} from '#source/pages/dialog-triggers';
import { reachablePoint } from '#source/pages/page-point';
import { settle } from '#source/pages/page-scroll';
import { withoutLeaving } from '#source/pages/page-visit';
import { waitForShownPictures } from '#source/pages/shown-pictures';
import { dialogTextFitProblems } from '#source/pages/text-fit';
import { CONTROL_SELECTOR, dialogTouchAreaProblems } from '#source/pages/touch-area';

const TOLERANCE_IN_PIXELS = 1;
const insideChecks = {
  accessibility: dialogAccessibilityProblems,
  'broken-phrases': dialogPhraseProblems,
  'text-fit': dialogTextFitProblems,
  'touch-area': dialogTouchAreaProblems,
} as const;
const selectors = {
  control: CONTROL_SELECTOR,
  dialog: 'dialog, [role="dialog"], [role="alertdialog"]',
  opened: `:is(${dialogSelectors.dialog}):not([data-toolkit-before])`,
  opener: ':is([aria-haspopup="dialog"], [aria-controls]):not(:disabled, [aria-disabled="true"])',
  title: 'h1, h2, h3, h4, h5, h6',
} as const;

export async function openDialogProblems(page: Page): Promise<ReadonlyArray<string>> {
  const address = page.url();
  const indexes = openersOfEachLook(await page.evaluate(readOpeners, selectors));
  const problems = new Set<string>();
  await withoutLeaving(page, async () => {
    for (const [visitCount, index] of indexes.entries()) {
      if (visitCount > 0) {
        await reload(page, address);
      }
      await page.evaluate(targetTrigger, { index, trigger: selectors.opener });
      const name = await page.evaluate(noteTarget, dialogSelectors.open);
      for (const problem of await openerProblems(page, name ?? '')) {
        problems.add(problem);
      }
    }
  });
  return [...problems];
}

async function openerProblems(page: Page, name: string): Promise<ReadonlyArray<string>> {
  const { isDark, isPhone } = await page.evaluate(readDevice);
  const target = page.locator('[data-toolkit-target]');
  if ((await target.count()) === 0) {
    return [];
  }
  await target.evaluate(centerWithoutFocus);
  await waitForShownPictures(page);
  const openerBox = await target.evaluate(readBox);
  const pagePictures = await pictureLooks(page, 'body');
  const showPictures = await holdPictures(page);
  await pressWithMouse(page, target);
  const isOpen = await page.evaluate(leaveOutHiddenDialogs, selectors.opened);
  if (!isOpen) {
    await showPictures();
    return [];
  }
  const parts = await page.evaluateHandle(dialogParts, selectors);
  const before = await parts.evaluate(readParts);
  const ringName = await page.evaluate(ringOnControl, selectors);
  const hasLatePictures = await showPictures();
  const after = await parts.evaluate(readParts);
  const insideProblems = [await insideCheckProblems(page, 'accessibility')];
  if (isDark) {
    const pictures = { openerBox, pagePictures };
    const isBrighter = await isBrighterThanPage(page, selectors.opened, pictures);
    return [
      isBrighter
        ? `the dialog of "${name}" shows its picture brighter than the page does, give it the same filter`
        : [],
      insideDialog(name, insideProblems),
    ].flat();
  }
  if (isPhone) {
    insideProblems.push(
      await insideCheckProblems(page, 'touch-area'),
      await insideCheckProblems(page, 'text-fit'),
    );
  } else {
    insideProblems.push(await insideCheckProblems(page, 'broken-phrases'));
  }
  return [
    (hasLatePictures ? movedPartProblem(name, before, after) : null) ?? [],
    ringName == null
      ? []
      : `the mouse opens the dialog of "${name}" with a focus ring on "${ringName}", give the focus to the dialog itself`,
    insideDialog(name, insideProblems),
  ].flat();
}

async function insideCheckProblems(
  page: Page,
  name: keyof typeof insideChecks,
): Promise<ReadonlyArray<string>> {
  const problems: string[] = [];
  if (!Object.hasOwn(configuration().skippedPageChecks, name)) {
    problems.push(...(await insideChecks[name](page, selectors.opened)));
  }
  return problems;
}

function centerWithoutFocus(control: Element): void {
  control.scrollIntoView({ behavior: 'instant', block: 'center' });
  control.addEventListener('mousedown', (event) => {
    event.preventDefault();
  });
}

function dialogParts({ control, opened, title }: DialogSearch): ReadonlyArray<Element> {
  const dialog = document.querySelector(opened);
  return dialog == null
    ? []
    : [[dialog], [...dialog.querySelectorAll(title)], [...dialog.querySelectorAll(control)]].flat();
}

function hasMoved(one: Box, other: Box): boolean {
  return hasOtherSize(one, other) || isApart(one.left, other.left) || isApart(one.top, other.top);
}

function hasOtherSize(one: Box, other: Box): boolean {
  return isApart(one.height, other.height) || isApart(one.width, other.width);
}

function insideDialog(
  name: string,
  problems: ReadonlyArray<ReadonlyArray<string>>,
): ReadonlyArray<string> {
  return problems.flat().map((problem) => `${problem}, in the dialog of "${name}"`);
}

function isApart(one: number, other: number): boolean {
  return Math.abs(one - other) > TOLERANCE_IN_PIXELS;
}

function leaveOutHiddenDialogs(opened: string): boolean {
  for (const dialog of document.querySelectorAll<HTMLElement>(opened)) {
    if (dialog.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
      continue;
    }
    dialog.dataset.toolkitBefore = '';
  }
  return document.querySelector(opened) != null;
}

function movedPartProblem(
  name: string,
  before: ReadonlyArray<Part>,
  after: ReadonlyArray<Part>,
): string | null {
  const advice = 'when its pictures arrive, give each picture a box with its ratio';
  for (const [index, part] of before.entries()) {
    const other = after[index];
    if (other == null || part.width === 0 || other.width === 0 || !hasMoved(part, other)) {
      continue;
    }
    return index === 0 && hasOtherSize(part, other)
      ? `the dialog of "${name}" goes from ${sizeText(part)} to ${sizeText(other)} pixels ${advice}`
      : `"${part.name}" moves in the dialog of "${name}" ${advice}`;
  }
  return null;
}

function openersOfEachLook(openers: ReadonlyArray<Opener>): ReadonlyArray<number> {
  const longest = new Map<string, Opener>();
  for (const opener of openers) {
    if (opener.letterCount <= (longest.get(opener.look)?.letterCount ?? -1)) {
      continue;
    }
    longest.set(opener.look, opener);
  }
  return Array.from(longest.values(), ({ index }) => index);
}

async function pressWithMouse(page: Page, target: Locator): Promise<void> {
  const point = await target.evaluate(reachablePoint);
  if (point == null) {
    await page.evaluate(pressTarget);
  } else {
    await page.mouse.move(point.leftInPixels, point.topInPixels);
    await page.mouse.down();
    await page.mouse.up();
  }
  await settle(page);
}

function readBox(element: Element): Box {
  const { height, left, top, width } = element.getBoundingClientRect();
  return { height, left, top, width };
}

function readDevice(): Device {
  return {
    isDark: matchMedia('(prefers-color-scheme: dark)').matches,
    isPhone: matchMedia('(pointer: coarse)').matches,
  };
}

function readOpeners({ dialog, opener }: DialogSearch): ReadonlyArray<Opener> {
  const openers: Opener[] = [];
  for (const [index, control] of document.querySelectorAll(opener).entries()) {
    const id = CSS.escape(control.getAttribute('aria-controls') ?? '');
    const controlled = document.querySelector(`:is(${dialog})[id="${id}"]`);
    if (
      (control.ariaHasPopup !== 'dialog' && controlled == null) ||
      !control.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ) {
      continue;
    }
    const looks = [[control], [...(controlled?.querySelectorAll('*') ?? [])]]
      .flat()
      .map(({ classList, localName }) => [localName, ...[...classList].toSorted()].join('.'));
    openers.push({
      index,
      letterCount: controlled?.textContent.length ?? 0,
      look: [...new Set(looks)].join(' '),
    });
  }
  return openers;
}

function readParts(parts: ReadonlyArray<Element>): ReadonlyArray<Part> {
  return parts.map((part) => {
    const { height, left, top, width } = part.getBoundingClientRect();
    const name = (part.ariaLabel ?? part.textContent ?? '').replaceAll(/\s+/gu, ' ').trim();
    return { height, left, name, top, width };
  });
}

function ringOnControl({ control, opened }: DialogSearch): string | null {
  const focused = document.activeElement;
  if (
    !(focused instanceof HTMLElement) ||
    !focused.matches(control) ||
    focused.role === 'combobox' ||
    focused.closest(opened) == null
  ) {
    return null;
  }
  const look = (): string => {
    const { borderColor, boxShadow, outline, outlineStyle } = getComputedStyle(focused);
    return [borderColor, boxShadow, outlineStyle === 'none' ? '' : outline].join('|');
  };
  focused.style.transition = 'none';
  const lookWithFocus = look();
  focused.blur();
  const name = (focused.ariaLabel ?? focused.textContent ?? '').replaceAll(/\s+/gu, ' ').trim();
  return look() === lookWithFocus ? null : name;
}

function sizeText({ height, width }: Box): string {
  return `${width.toFixed(0)} by ${height.toFixed(0)}`;
}

type Device = { isDark: boolean; isPhone: boolean };

type DialogSearch = typeof selectors;

type Opener = { index: number; letterCount: number; look: string };

type Part = Box & PartName;

type PartName = { name: string };

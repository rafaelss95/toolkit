import type { Locator, Page } from '@playwright/test';
import type { ControlPoint, PagePart } from '#source/pages/control-points';
import { controlLabel, controlPoints, partLabel } from '#source/pages/control-points';
import { settle } from '#source/pages/page-scroll';
import { withoutHash, withoutLeaving } from '#source/pages/page-visit';

const CONTROL_SELECTOR =
  'a[href], button, input:not([type="hidden"]), select, summary, textarea, [role="button"], [role="tab"]';
const COVERED_ATTRIBUTE_NAME = 'data-toolkit-covered';
const NOTICE_SELECTOR = '[data-toolkit-notice]';

export async function coveredControlProblems(page: Page): Promise<ReadonlyArray<string>> {
  await settle(page);
  const covered: Locator[] = [];
  for (const control of await page.locator(CONTROL_SELECTOR).all()) {
    if ((await coverOf(control)) == null) {
      continue;
    }
    const mark = { index: String(covered.length), name: COVERED_ATTRIBUTE_NAME };
    await control.evaluate(markControl, mark);
    covered.push(page.locator(`[${mark.name}="${mark.index}"]`));
  }
  await withoutLeaving(page, () => answerNotices(page));
  const problems = new Set<string>();
  for (const control of covered) {
    const cover = (await control.count()) === 0 ? null : await coverOf(control);
    if (cover == null) {
      continue;
    }
    problems.add(
      `no click reaches ${await controlLabel(control)}, ${partLabel(cover)} lies on top of it, move one of them or give the one on top pointer-events: none`,
    );
  }
  return [...problems];
}

async function answerNotices(page: Page): Promise<void> {
  const address = withoutHash(page.url());
  let hasReloaded = false;
  await page.route('**/*', (route) => {
    const request = route.request();
    hasReloaded ||= request.isNavigationRequest() && request.url() === address;
    return request.isNavigationRequest() ? route.abort('aborted') : route.fallback();
  });
  for (const notice of await page.locator(NOTICE_SELECTOR).elementHandles()) {
    for (const button of await notice.$$('button, [role="button"]')) {
      if (!(await notice.isVisible())) {
        break;
      }
      await button.evaluate((element) => {
        const options = { bubbles: true, cancelable: true, composed: true };
        element.dispatchEvent(new MouseEvent('click', options));
      });
      await settle(page);
      if (hasReloaded) {
        hasReloaded = false;
        await notice.evaluate(hideNotice);
      }
    }
  }
}

async function coverOf(control: Locator): Promise<PagePart | null> {
  const found = await control.evaluateHandle(elementOnTop, await controlPoints(control));
  const cover = found.asElement();
  const covered = await control.elementHandle();
  return cover == null || (await cover.evaluate(isOtherSlide, covered))
    ? null
    : cover.evaluate(readCover, covered);
}

function elementOnTop(control: Element, points: ReadonlyArray<ControlPoint>): Element | null {
  const isSameLink = (link: HTMLAnchorElement | null): boolean =>
    control instanceof HTMLAnchorElement && link?.href === control.href;
  const isDisabled = control.matches(':disabled, [aria-disabled="true"]');
  const covers: Element[] = [];
  for (const { leftInPixels, topInPixels } of points) {
    const stack = document.elementsFromPoint(leftInPixels, topInPixels);
    const [hit] = stack;
    if (hit == null || !stack.some((element) => control.contains(element))) {
      return null;
    }
    if (
      control.contains(hit) ||
      hit.closest('label')?.control === control ||
      isSameLink(hit.closest('a'))
    ) {
      return null;
    }
    covers.push(hit);
  }
  const [cover] = covers;
  return isDisabled ? null : (cover ?? null);
}

function hideNotice(notice: Element): void {
  if (notice instanceof HTMLElement) {
    notice.style.setProperty('display', 'none', 'important');
  }
}

function isOtherSlide(cover: Element, control: Element | null): boolean {
  let own = control;
  while (own?.parentElement?.contains(cover) === false) {
    own = own.parentElement;
  }
  const other = [...(own?.parentElement?.children ?? [])].find((child) => child.contains(cover));
  if (own == null || other == null) {
    return false;
  }
  const names = [...own.classList].filter((name) => !name.startsWith('astro-'));
  const [ownPlace, otherPlace] = [own, other].map((slide) => {
    const { left, top, width } = slide.getBoundingClientRect();
    return [left, top, width].map((side) => Math.round(side)).join(' ');
  });
  return ownPlace === otherPlace && names.some((name) => other.classList.contains(name));
}

function markControl(control: Element, { index, name }: ControlMark): void {
  control.setAttribute(name, index);
}

function readCover(cover: Element, control: Element | null): PagePart {
  let layer: Element | null = cover;
  while (layer != null && !/fixed|sticky/u.test(getComputedStyle(layer).position)) {
    layer = layer.parentElement;
  }
  layer?.toggleAttribute('data-toolkit-notice', true);
  const named = cover.closest('[class]');
  const { classList, localName } = named?.contains(control) === false ? named : cover;
  return { classNames: [...classList], localName };
}

type ControlMark = { index: string; name: string };

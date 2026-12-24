import type { Page } from '@playwright/test';
import { SCROLLER_SELECTOR } from '#source/pages/page-scroll';
import { skipMotion } from '#source/pages/skip-motion';

const PART_SELECTOR =
  'a[href], button, footer, h1, h2, h3, h4, header, input, li, main, p, section, select, summary, textarea';

export function markParts(page: Page, leftOutSelector: string): Promise<void> {
  return page.evaluate(markVisibleParts, { leftOutSelector, partSelector: PART_SELECTOR });
}

export async function readPlaces(page: Page): Promise<PagePlaces> {
  await skipMotion(page);
  return page.evaluate(partPlaces, SCROLLER_SELECTOR);
}

function markVisibleParts({ leftOutSelector, partSelector }: PartSearch): void {
  for (const animation of document.getAnimations()) {
    if (animation.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY) {
      continue;
    }
    animation.pause();
  }
  for (const element of document.querySelectorAll('body *')) {
    const isPart =
      element.matches(partSelector) ||
      ['fixed', 'sticky'].includes(getComputedStyle(element).position);
    element.toggleAttribute(
      'data-toolkit-part',
      isPart && element.closest(leftOutSelector) == null,
    );
  }
}

function partPlaces(scrollerSelector: string): PagePlaces {
  return {
    parts: Array.from(document.querySelectorAll('[data-toolkit-part]'), (element) => {
      const { bottom, left, right, top } = element.getBoundingClientRect();
      const className = [...element.classList].find((name) => !name.startsWith('astro-'));
      const isVisible = element.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
      });
      const name = className == null ? element.localName : `.${className}`;
      return { bottom, isVisible, left, name, right, top };
    }),
    scrollTop: document.querySelector(scrollerSelector)?.scrollTop ?? 0,
  };
}

export type PagePlaces = { parts: ReadonlyArray<PartPlace>; scrollTop: number };

export type PartPlace = {
  bottom: number;
  isVisible: boolean;
  left: number;
  name: string;
  right: number;
  top: number;
};

type PartSearch = { leftOutSelector: string; partSelector: string };

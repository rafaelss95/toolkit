import type { Page } from '@playwright/test';
import { SCROLLER_SELECTOR } from '#source/pages/page-scroll';
import { skipMotion } from '#source/pages/skip-motion';

const PART_SELECTOR =
  'a[href], button, footer, h1, h2, h3, h4, header, input, li, main, p, section, select, summary, textarea';

export async function placeReader(page: Page, leftOutSelector: string): Promise<PlaceReader> {
  const parts = await page.evaluateHandle(partElements, {
    leftOutSelector,
    partSelector: PART_SELECTOR,
  });
  return async () => {
    await skipMotion(page);
    return parts.evaluate(partPlaces, SCROLLER_SELECTOR);
  };
}

function partElements({ leftOutSelector, partSelector }: PartSearch): ReadonlyArray<Element> {
  for (const animation of document.getAnimations()) {
    if (animation.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY) {
      continue;
    }
    animation.pause();
  }
  return [...document.querySelectorAll('body *')].filter((element) => {
    const isPart =
      element.matches(partSelector) ||
      ['fixed', 'sticky'].includes(getComputedStyle(element).position);
    return isPart && element.closest(leftOutSelector) == null;
  });
}

function partPlaces(parts: ReadonlyArray<Element>, scrollerSelector: string): PagePlaces {
  return {
    parts: parts.map((element) => {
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

type PartPlace = {
  bottom: number;
  isVisible: boolean;
  left: number;
  name: string;
  right: number;
  top: number;
};

type PartSearch = { leftOutSelector: string; partSelector: string };

export type PlaceReader = () => Promise<PagePlaces>;

import type { Page } from '@playwright/test';
import { settle, visitEveryScreen } from '#source/pages/page-scroll';

const FIRST_PART_NUMBER = 1;
const MAXIMUM_PART_COUNT = 50;
const PICTURE_LIMIT_IN_MILLISECONDS = 10_000;
const SECTION_SELECTOR = 'main > section';

export async function pagePictures(page: Page): Promise<ReadonlyArray<PagePicture>> {
  const sections = await page.evaluate(shownSections, SECTION_SELECTOR);
  if (sections.length === 0) {
    return screenPictures(page);
  }
  const pictures: PagePicture[] = [];
  for (const { name, sectionIndex } of sections) {
    for (let partNumber = FIRST_PART_NUMBER; partNumber <= MAXIMUM_PART_COUNT; partNumber += 1) {
      const part = { partNumber, sectionIndex, selector: SECTION_SELECTOR };
      await page.evaluate(showSectionPart, part);
      await settle(page);
      await page.evaluate(showEveryPicture, PICTURE_LIMIT_IN_MILLISECONDS);
      const { clip, isLast } = await page.evaluate(showSectionPart, part);
      if (clip != null) {
        const suffix = partNumber === FIRST_PART_NUMBER ? '' : `-${String(partNumber)}`;
        pictures.push({ image: await pictureOf(page, clip), name: `${name}${suffix}` });
      }
      if (isLast) {
        break;
      }
    }
  }
  return pictures;
}

async function screenPictures(page: Page): Promise<ReadonlyArray<PagePicture>> {
  const pictures: PagePicture[] = [];
  await visitEveryScreen(page, async () => {
    await page.evaluate(showEveryPicture, PICTURE_LIMIT_IN_MILLISECONDS);
    const name = `screen-${String(pictures.length + 1)}`;
    pictures.push({ image: await pictureOf(page), name });
  });
  return pictures;
}

function pictureOf(page: Page, clip: DOMRect | null = null): Promise<Buffer> {
  const options = { animations: 'disabled', caret: 'hide' } as const;
  return page.screenshot(clip == null ? options : { ...options, clip });
}

function shownSections(selector: string): ReadonlyArray<ShownSection> {
  const counts = new Map<string, number>();
  const sections: ShownSection[] = [];
  for (const [sectionIndex, section] of document
    .querySelectorAll<HTMLElement>(selector)
    .entries()) {
    const [firstClass = ''] = section.classList;
    const ownNames = [section.dataset.part ?? '', section.id, firstClass];
    const fallbackName = `section-${String(sectionIndex + 1)}`;
    const ownName = ownNames.find((text) => text.length > 0) ?? fallbackName;
    const name = ownName.toLowerCase().replaceAll(/[^a-z0-9]+/gu, '-');
    const count = (counts.get(name) ?? 0) + 1;
    counts.set(name, count);
    if (!section.checkVisibility()) {
      continue;
    }
    sections.push({ name: count === 1 ? name : `${name}-copy-${String(count)}`, sectionIndex });
  }
  return sections;
}

async function showEveryPicture(limitInMilliseconds: number): Promise<void> {
  const decodes: Promise<unknown>[] = [];
  for (const image of document.images) {
    const { bottom, height, top } = image.getBoundingClientRect();
    if (height === 0 || bottom <= 0 || top >= globalThis.innerHeight) {
      continue;
    }
    decodes.push(image.decode());
  }
  const limit = new Promise((resolve) => {
    globalThis.setTimeout(resolve, limitInMilliseconds);
  });
  await Promise.race([Promise.allSettled(decodes), limit]);
}

function showSectionPart({ partNumber, sectionIndex, selector }: SectionPart): ShownPart {
  const screenStepRatio = 0.7;
  const section = document.querySelectorAll<HTMLElement>(selector)[sectionIndex];
  if (section == null) {
    return { clip: null, isLast: true };
  }
  if (partNumber > 1) {
    const offset = globalThis.innerHeight * screenStepRatio * (partNumber - 1);
    section.style.scrollMarginTop = `${String(-Math.round(offset))}px`;
  }
  section.scrollIntoView({ behavior: 'instant', block: 'start' });
  section.style.removeProperty('scroll-margin-top');
  const { bottom, left, right, top } = section.getBoundingClientRect();
  const start = { left: Math.max(0, Math.floor(left)), top: Math.max(0, Math.floor(top)) };
  const clip = new DOMRect(
    start.left,
    start.top,
    Math.min(globalThis.innerWidth, Math.ceil(right)) - start.left,
    Math.min(globalThis.innerHeight, Math.ceil(bottom)) - start.top,
  );
  return {
    clip: clip.height > 0 && clip.width > 0 ? clip : null,
    isLast: bottom <= globalThis.innerHeight,
  };
}

export type PagePicture = { image: Buffer; name: string };

type SectionPart = { partNumber: number; sectionIndex: number; selector: string };

type ShownPart = { clip: DOMRect | null; isLast: boolean };

type ShownSection = { name: string; sectionIndex: number };

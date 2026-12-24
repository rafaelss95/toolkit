import type { Page } from '@playwright/test';

const partSearch = {
  inlineDisplays: ['contents', 'inline', 'inline-block'],
  leftOut: 'code, kbd, noscript, option, pre, samp, script, style, svg, template, textarea',
  picture: 'canvas, img, input, svg, video',
} as const;
const valueAttributes = ['alt', 'aria-label', 'placeholder', 'title'] as const;

export async function readPhrasesOfPage(
  page: Page,
  container: string,
  measureSource: string,
): Promise<PagePhrases> {
  const groups = await page.evaluateHandle(phraseGroups, { ...partSearch, container });
  const measures = await groups.evaluate(readMeasures, measureSource);
  const phrases = await groups.evaluate(readPhrases);
  await groups.dispose();
  return { measures, phrases };
}

export function readValues(page: Page, container: string): Promise<ReadonlyArray<PageValue>> {
  return page.evaluate(valuesOf, {
    attributes: valueAttributes,
    container,
    leftOut: partSearch.leftOut,
  });
}

function phraseGroups({
  container,
  inlineDisplays,
  leftOut,
  picture,
}: PartSearch): ReadonlyArray<ReadonlyArray<PhraseNode>> {
  const groups: PhraseNode[][] = [];
  let lastBlock: Element | null = null;
  const blockOf = (element: Element): Element | null => {
    let block: Element | null = element;
    while (block != null && inlineDisplays.includes(getComputedStyle(block).display)) {
      block = block.parentElement;
    }
    return block != null && block.getBoundingClientRect().width > 1 ? block : null;
  };
  const ownerOf = (node: Node): Element | null => {
    if (node instanceof Element) {
      const isStyledIcon =
        node.matches(':empty:not(svg *)') && node.getBoundingClientRect().width > 0;
      return isStyledIcon || node.matches(picture) ? node : null;
    }
    return node.parentElement?.closest(leftOut) == null ? node.parentElement : null;
  };
  const addPart = (part: PhraseNode, block: Element): void => {
    if (block === lastBlock) {
      groups.at(-1)?.push(part);
    } else {
      groups.push([part]);
    }
    lastBlock = block;
  };
  const root = document.querySelector(container);
  if (root == null) {
    return [];
  }
  const walker = document.createTreeWalker(root);
  while (walker.nextNode() != null) {
    const { currentNode: node } = walker;
    if (node instanceof Element && node.matches('br')) {
      lastBlock = null;
    }
    const owner = ownerOf(node);
    const block =
      owner?.checkVisibility({ visibilityProperty: true }) === true ? blockOf(owner) : null;
    if (block != null && (node instanceof Element || node instanceof Text)) {
      addPart(node, block);
    }
  }
  return groups;
}

function readMeasures(
  groups: ReadonlyArray<ReadonlyArray<PhraseNode>>,
  measureSource: string,
): ReadonlyArray<Measure> {
  const measures: Measure[] = [];
  for (const nodes of groups) {
    const places: LetterPlace[] = [];
    let text = '';
    for (const node of nodes) {
      const letters = node instanceof Text ? node.data : '\u{FFFC}';
      text += letters;
      for (const offset of letters.split('').keys()) {
        places.push({ node, offset });
      }
    }
    for (const { 0: match, index } of text.matchAll(new RegExp(measureSource, 'gu'))) {
      const start = places[index];
      const end = places[index + match.length - 1];
      if (start == null || end == null) {
        continue;
      }
      const range = document.createRange();
      range.setStart(start.node, start.offset);
      range.setEnd(end.node, end.offset + 1);
      const boxes = Array.from(range.getClientRects(), ({ bottom, left, right, top }) => ({
        bottom,
        left,
        right,
        top,
      }));
      measures.push({ boxes, text: match });
    }
  }
  return measures;
}

function readPhrases(groups: ReadonlyArray<ReadonlyArray<PhraseNode>>): ReadonlyArray<Phrase> {
  const parents: Element[] = [];
  const range = document.createRange();
  const boxOf = (node: PhraseNode, offset: number): PartBox => {
    if (node instanceof Text) {
      range.setStart(node, offset);
      range.setEnd(node, offset + 1);
    } else {
      range.selectNode(node);
    }
    const { bottom, left, right, top } = range.getBoundingClientRect();
    return { bottom, left, right, top };
  };
  const partOf = (node: PhraseNode, parent: Element, text: string): PhrasePart => {
    if (!parents.includes(parent)) {
      parents.push(parent);
    }
    return {
      firstBox: boxOf(node, text.search(/\S/u)),
      isRaised: parent.closest('sub, sup') != null,
      lastBox: boxOf(node, text.trimEnd().length - 1),
      letterSizeInPixels: Number(getComputedStyle(parent).fontSize.replace('px', '')),
      parentIndex: parents.indexOf(parent),
      text,
    };
  };
  const phrases: Phrase[] = [];
  for (const nodes of groups) {
    const parts: PhrasePart[] = [];
    let phrase = '';
    for (const node of nodes) {
      const { parentElement: parent } = node;
      const text = node instanceof Text ? node.data : '\u{FFFC}';
      phrase += text;
      if (text.trim().length === 0 || parent == null) {
        continue;
      }
      parts.push(partOf(node, parent, text));
    }
    if (parts.length > 0) {
      phrases.push({ parts, text: phrase.replaceAll(/\s+/gu, ' ').trim() });
    }
  }
  return phrases;
}

function valuesOf({ attributes, container, leftOut }: ValueSearch): ReadonlyArray<PageValue> {
  const values: PageValue[] = [];
  for (const element of document.querySelectorAll(`${container}, ${container} *`)) {
    const tagName = element.localName;
    for (const attribute of attributes) {
      const text = element.getAttribute(attribute);
      if (text != null) {
        values.push({ attribute, tagName, text });
      }
    }
    if (element.closest(leftOut) == null) {
      const texts = Array.from(element.childNodes, (node) =>
        node instanceof Text ? node.data : '',
      );
      values.push({ attribute: null, tagName, text: texts.join(' ') });
    }
  }
  return values;
}

type LetterPlace = { node: PhraseNode; offset: number };

type Measure = { boxes: ReadonlyArray<PartBox>; text: string };

export type PagePhrases = { measures: ReadonlyArray<Measure>; phrases: ReadonlyArray<Phrase> };

export type PageValue = { attribute: string | null; tagName: string; text: string };

export type PartBox = { bottom: number; left: number; right: number; top: number };

type PartSearch = {
  container: string;
  inlineDisplays: ReadonlyArray<string>;
  leftOut: string;
  picture: string;
};

export type Phrase = { parts: ReadonlyArray<PhrasePart>; text: string };

type PhraseNode = Element | Text;

export type PhrasePart = {
  firstBox: PartBox;
  isRaised: boolean;
  lastBox: PartBox;
  letterSizeInPixels: number;
  parentIndex: number;
  text: string;
};

type ValueSearch = { attributes: ReadonlyArray<string>; container: string; leftOut: string };

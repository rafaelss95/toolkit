import type { Page } from '@playwright/test';
import type {
  PagePhrases,
  PageValue,
  PartBox,
  Phrase,
  PhrasePart,
} from '#source/pages/phrase-parts';
import { settle } from '#source/pages/page-scroll';
import { readPhrasesOfPage, readValues } from '#source/pages/phrase-parts';

const DOUBLE_SEPARATOR_PATTERN = /[·•|,]\s+[·•|,]|,,/u;
const ESCAPED_VALUE_PATTERN =
  /\[object \w+\]|(?<![\p{L}\d_-])(?:Invalid Date|NaN|null|undefined|\d{4}-(?:0\d|1[0-2])-[0-3]\d(?:T[\d.:]+Z?)?)(?![\p{L}\d_-])/u;
const GLUED_PATTERN = /[,;:]␟\p{L}|(?<!\d)[,;:]␟\d|[.!?]␟\p{Lu}|\d␟\p{Lu}\p{Ll}/u;
const GLUED_WORD_PATTERN = /\p{L}{3}␟\d|\p{Ll}{2}␟\p{Lu}\p{Ll}/u;
const LOOSE_END_PATTERN = /\S\s*[·•|]$/u;
const LOOSE_START_PATTERN = /^[·•|,]\s*\S/u;
const MAXIMUM_SEAM_RATIO = 0.05;
const PICTURE_PATTERN = /\u{FFFC}/gu;
const SAME_LINE_SHARE_RATIO = 0.5;
const SEAM_WORD_COUNT = 3;
const SPACE_PATTERN = /\s+/gu;
const measureParts = {
  currency: String.raw`(?:US|R)?\$|€|£`,
  number: String.raw`\d+(?:[.,]\d+)*`,
  times: String.raw`\s*[x×]\s*`,
  unit: 'cm|mm|km|m|kg|mg|g|ml|mL|l|L|px|h|min|%|°C',
} as const;
const { currency, number, times, unit } = measureParts;
const MEASURE_SOURCE = [
  String.raw`(?:${currency})\s*${number}`,
  String.raw`${number}(?:${times}${number})*\s*(?:${unit})(?![\p{L}\d])`,
  `${number}(?:${times}${number})+`,
].join('|');
const screens = [
  { width: 320 },
  { width: 360 },
  { width: 390 },
  { width: 768 },
  { width: 1440 },
] as const;

export function brokenPhraseProblems(page: Page): Promise<ReadonlyArray<string>> {
  return problemsInside(page, 'body');
}

export function dialogPhraseProblems(page: Page, dialog: string): Promise<ReadonlyArray<string>> {
  return problemsInside(page, dialog);
}

async function problemsInside(page: Page, container: string): Promise<ReadonlyArray<string>> {
  const viewport = page.viewportSize();
  const readings: Reading[] = [];
  for (const { width } of screens) {
    await page.setViewportSize({ height: 900, width });
    await settle(page);
    const phrases = await readPhrasesOfPage(page, container, MEASURE_SOURCE);
    readings.push({ ...phrases, widthInPixels: width });
  }
  if (viewport != null) {
    await page.setViewportSize(viewport);
  }
  const glued = readings.flatMap(({ phrases }) => phrases.flatMap((phrase) => gluedTexts(phrase)));
  return [
    escapedValueProblems(await readValues(page, container)),
    brokenMeasureProblems(readings),
    Array.from(
      new Set(glued),
      (text) => `${text} have no space between them, write one in the markup`,
    ),
    looseSeparatorProblems(readings.map(({ phrases }) => phrases)),
  ].flat();
}

export function gluedTexts({ parts, text }: Phrase): ReadonlyArray<string> {
  const texts: string[] = [];
  let textBefore = '';
  for (const [index, part] of parts.entries()) {
    textBefore += part.text;
    const next = parts[index + 1];
    if (next == null || !isTouching(part, next)) {
      continue;
    }
    const seam = `${textBefore.trimEnd()}␟${next.text.trimStart()}`;
    const isGlued =
      GLUED_PATTERN.test(seam) || (GLUED_WORD_PATTERN.test(seam) && text.includes(' '));
    if (isGlued) {
      texts.push(`"${lastWords(part.text)}" and "${firstWords(next.text)}"`);
    }
  }
  return texts;
}

function brokenMeasureProblems(readings: ReadonlyArray<Reading>): ReadonlyArray<string> {
  const widths = new Map<string, Set<number>>();
  for (const { measures, widthInPixels } of readings) {
    for (const { boxes, text } of measures) {
      if (!isOnManyLines(boxes)) {
        continue;
      }
      const measure = text.replaceAll(SPACE_PATTERN, ' ');
      widths.set(measure, new Set(widths.get(measure)).add(widthInPixels));
    }
  }
  return Array.from(
    widths,
    ([text, brokenWidths]) =>
      `"${text}" breaks between two lines at ${[...brokenWidths].join(', ')} pixels, keep it whole with a no-break space`,
  );
}

function escapedValueProblems(values: ReadonlyArray<PageValue>): ReadonlyArray<string> {
  const problems = new Set<string>();
  for (const { attribute, tagName, text } of values) {
    const [value] = ESCAPED_VALUE_PATTERN.exec(text) ?? [];
    if (value == null) {
      continue;
    }
    problems.add(
      `the ${attribute ?? 'text'} of <${tagName}> shows "${value}" in "${text.replaceAll(SPACE_PATTERN, ' ').trim()}", write it for people or leave it out`,
    );
  }
  return [...problems];
}

function firstWords(text: string): string {
  return text.trim().split(SPACE_PATTERN).slice(0, SEAM_WORD_COUNT).join(' ');
}

function isBeside(one: PartBox | undefined, other: PartBox | undefined): boolean {
  return one != null && other != null && isOnOneLine(one, other);
}

function isLoose(phrase: Phrase, before?: Phrase, after?: Phrase): boolean {
  const endsLoose =
    LOOSE_END_PATTERN.test(phrase.text) &&
    !isBeside(phrase.parts.at(-1)?.lastBox, after?.parts.at(0)?.firstBox);
  return (
    endsLoose || startsLoose(phrase, before, after) || DOUBLE_SEPARATOR_PATTERN.test(phrase.text)
  );
}

function isOnManyLines(boxes: ReadonlyArray<PartBox>): boolean {
  const visible = boxes.filter(({ bottom, left, right, top }) => right > left && bottom > top);
  return visible.some((box, index) => index > 0 && !isOnOneLine(visible[index - 1] ?? box, box));
}

function isOnOneLine(one: PartBox, other: PartBox): boolean {
  const overlap = Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top);
  const height = Math.min(one.bottom - one.top, other.bottom - other.top);
  return overlap > height * SAME_LINE_SHARE_RATIO;
}

function isTouching(part: PhrasePart, next: PhrasePart): boolean {
  const gapInPixels = Math.min(
    Math.abs(next.firstBox.left - part.lastBox.right),
    Math.abs(part.lastBox.left - next.firstBox.right),
  );
  const isSameText = part.parentIndex === next.parentIndex;
  const isRaised = part.isRaised || next.isRaised;
  return (
    !isSameText &&
    !isRaised &&
    isOnOneLine(part.lastBox, next.firstBox) &&
    gapInPixels < part.letterSizeInPixels * MAXIMUM_SEAM_RATIO
  );
}

function lastWords(text: string): string {
  return text.trim().split(SPACE_PATTERN).slice(-SEAM_WORD_COUNT).join(' ');
}

function looseSeparatorProblems(
  screenPhrases: ReadonlyArray<ReadonlyArray<Phrase>>,
): ReadonlyArray<string> {
  const loose = new Set<string>();
  const whole = new Set<string>();
  for (const phrases of screenPhrases) {
    for (const [index, phrase] of phrases.entries()) {
      const texts = isLoose(phrase, phrases[index - 1], phrases[index + 1]) ? loose : whole;
      texts.add(phrase.text);
    }
  }
  const problems: string[] = [];
  for (const text of loose) {
    if (whole.has(text)) {
      continue;
    }
    problems.push(
      `"${text.replaceAll(PICTURE_PATTERN, '').trim()}" has a loose separator, leave it out when the value beside it is empty`,
    );
  }
  return problems;
}

function startsLoose({ parts, text }: Phrase, before?: Phrase, after?: Phrase): boolean {
  const isListed = [before, after].some((phrase) => LOOSE_START_PATTERN.test(phrase?.text ?? ''));
  return (
    LOOSE_START_PATTERN.test(text) &&
    !isListed &&
    !isBeside(before?.parts.at(-1)?.lastBox, parts.at(0)?.firstBox)
  );
}

type Reading = PagePhrases & ReadingScreen;

type ReadingScreen = { widthInPixels: number };

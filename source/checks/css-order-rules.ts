import { matchingBrace, readUntilBraceOrSemicolon, skipGap } from '#source/checks/css-text';
import { naturalOrder } from '#source/checks/natural-order';

const PROPERTY_NAME_PATTERN = /^\s*(-?[a-z]+(?:-[a-z]+)*)\s*:/u;
const VARIABLE_NAME_PATTERN = /^\s*(--[A-Za-z0-9_-]+)\s*:/u;
const MAXIMUM_ORDER_PASS_COUNT = 8;
const shorthandLonghands = new Map<string, ReadonlyArray<string>>([
  ['animation', ['animation-delay', 'animation-name', 'animation-play-state']],
  ['background', ['background-color']],
  [
    'border',
    [
      'border-bottom',
      'border-bottom-color',
      'border-color',
      'border-left',
      'border-right',
      'border-style',
      'border-top',
      'border-top-color',
    ],
  ],
  ['border-bottom', ['border-bottom-color']],
  ['border-top', ['border-top-color']],
  ['flex', ['flex-basis', 'flex-direction', 'flex-grow', 'flex-shrink', 'flex-wrap']],
  [
    'font',
    [
      'font-family',
      'font-size',
      'font-style',
      'font-variant-numeric',
      'font-weight',
      'line-height',
    ],
  ],
  ['gap', ['column-gap', 'row-gap']],
  ['inset', ['bottom', 'left', 'right', 'top']],
  ['margin', ['margin-bottom', 'margin-left', 'margin-right', 'margin-top']],
  ['overflow', ['overflow-x', 'overflow-y']],
  ['padding', ['padding-bottom', 'padding-inline', 'padding-left', 'padding-right', 'padding-top']],
  [
    'text-decoration',
    ['text-decoration-color', 'text-decoration-line', 'text-decoration-thickness'],
  ],
  ['transition', ['transition-delay']],
]);

export function customPropertyOrderProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (sortCustomProperties(text) === text) {
    return [];
  }
  return [`${filePath} custom properties are not alphabetical`];
}

export function propertyOrderProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (sortStyleOrder(text) === text) {
    return [];
  }
  return [`${filePath} properties are not in safe alphabetical order`];
}

function sortCustomProperties(text: string): string {
  return sortedBlock(text, 0, text.length, false);
}

export function sortStyleOrder(text: string): string {
  let current = text;
  for (let passCount = 0; passCount < MAXIMUM_ORDER_PASS_COUNT; passCount += 1) {
    const next = sortedBlock(current, 0, current.length, true);
    if (next === current) {
      break;
    }
    current = next;
  }
  return current;
}

function customPropertyName(declaration: string): string {
  const [, name = ''] = VARIABLE_NAME_PATTERN.exec(declaration) ?? [];
  return name;
}

function declarationName(declaration: string): string {
  const customName = customPropertyName(declaration);
  if (customName.length > 0) {
    return customName;
  }
  const [, name = ''] = PROPERTY_NAME_PATTERN.exec(declaration) ?? [];
  return name;
}

function expandedLonghands(name: string): ReadonlySet<string> {
  const found = new Set<string>();
  const pending = [...(shorthandLonghands.get(name) ?? [])];
  for (let next = pending.pop(); next != null; next = pending.pop()) {
    if (found.has(next)) {
      continue;
    }
    found.add(next);
    pending.push(...(shorthandLonghands.get(next) ?? []));
  }
  return found;
}

function propertiesConflict(one: string, other: string): boolean {
  return one === other || expandedLonghands(one).has(other) || expandedLonghands(other).has(one);
}

function conflictFreeSegments(
  pieces: ReadonlyArray<Piece>,
  declarationIndexes: ReadonlyArray<number>,
): ReadonlyArray<ReadonlyArray<number>> {
  const segments: number[][] = [];
  let segment: number[] = [];
  let segmentNames: string[] = [];
  for (const index of declarationIndexes) {
    const name = declarationName(pieces[index]?.text ?? '');
    if (segmentNames.some((earlier) => propertiesConflict(earlier, name))) {
      segments.push(segment);
      segment = [];
      segmentNames = [];
    }
    segment.push(index);
    segmentNames.push(name);
  }
  segments.push(segment);
  return segments;
}

function safelySortedPieces(pieces: ReadonlyArray<Piece>): ReadonlyArray<Piece> {
  const sorted = pieces.map((piece) => ({ ...piece }));
  const declarationIndexes: number[] = [];
  for (const [index, piece] of pieces.entries()) {
    if (declarationName(piece.text).length === 0) {
      continue;
    }
    declarationIndexes.push(index);
  }
  for (const indexes of conflictFreeSegments(pieces, declarationIndexes)) {
    const texts = indexes.map((index) => sorted[index]?.text ?? '');
    texts.sort((one, other) => naturalOrder(declarationName(one), declarationName(other)));
    for (const [order, index] of indexes.entries()) {
      const piece = sorted[index];
      if (piece != null) {
        piece.text = texts[order] ?? piece.text;
      }
    }
  }
  return sorted;
}

function sortedBlock(text: string, start: number, end: number, isSafe: boolean): string {
  const pieces: Piece[] = [];
  let cursor = start;
  while (cursor < end) {
    const gapStart = cursor;
    cursor = skipGap(text, cursor, end);
    if (cursor >= end) {
      pieces.push({ isCustom: false, text: text.slice(gapStart, cursor) });
      break;
    }
    const stop = readUntilBraceOrSemicolon(text, cursor, end);
    if (text.charAt(stop) === '{') {
      const close = matchingBrace(text, stop);
      const inner = sortedBlock(text, stop + 1, close, isSafe);
      pieces.push({ isCustom: false, text: `${text.slice(gapStart, stop + 1)}${inner}}` });
      cursor = close + 1;
      continue;
    }
    const declarationEnd = stop < end && ';}'.includes(text.charAt(stop)) ? stop + 1 : stop;
    const declaration = text.slice(cursor, declarationEnd);
    pieces.push(
      { isCustom: false, text: text.slice(gapStart, cursor) },
      { isCustom: customPropertyName(declaration).length > 0, text: declaration },
    );
    cursor = declarationEnd;
  }
  const customTexts: string[] = [];
  for (const piece of pieces) {
    if (!piece.isCustom) {
      continue;
    }
    customTexts.push(piece.text);
  }
  customTexts.sort((one, other) =>
    naturalOrder(customPropertyName(one), customPropertyName(other)),
  );
  let customIndex = 0;
  const customSorted = pieces.map((piece) => {
    if (!piece.isCustom) {
      return piece;
    }
    const sortedText = customTexts[customIndex] ?? piece.text;
    customIndex += 1;
    return { isCustom: true, text: sortedText };
  });
  const ordered = isSafe ? safelySortedPieces(customSorted) : customSorted;
  return ordered.map((piece) => piece.text).join('');
}

type Piece = { isCustom: boolean; text: string };

import { propertiesConflict } from '#source/checks/css-longhands';
import { matchingBrace, readUntilBraceOrSemicolon, skipGap } from '#source/checks/css-text';
import { naturalOrder } from '#source/checks/natural-order';

const CUSTOM_PROPERTY_PREFIX = '--';
const PROPERTY_NAME_PATTERN = /^\s*(-?[a-z]+(?:-[a-z]+)*)\s*:/u;
const VARIABLE_NAME_PATTERN = /^\s*(--[A-Za-z0-9_-]+)\s*:/u;
const MAXIMUM_ORDER_PASS_COUNT = 8;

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

function declarationName(declaration: string): string {
  const [, customName = ''] = VARIABLE_NAME_PATTERN.exec(declaration) ?? [];
  const [, name = ''] = PROPERTY_NAME_PATTERN.exec(declaration) ?? [];
  return customName.length === 0 ? name : customName;
}

function blockPieces(
  text: string,
  start: number,
  end: number,
  isSafe: boolean,
): ReadonlyArray<Piece> {
  const pieces: Piece[] = [];
  let cursor = start;
  while (cursor < end) {
    const gapStart = cursor;
    cursor = skipGap(text, cursor, end);
    pieces.push({ isBarrier: false, name: '', text: text.slice(gapStart, cursor) });
    if (cursor >= end) {
      break;
    }
    const pieceStart = cursor;
    const stop = readUntilBraceOrSemicolon(text, cursor, end);
    if (text.charAt(stop) === '{') {
      const close = matchingBrace(text, stop);
      const inner = sortedBlock(text, stop + 1, close, isSafe);
      const nested = `${text.slice(pieceStart, stop + 1)}${inner}}`;
      pieces.push({ isBarrier: true, name: '', text: nested });
      cursor = close + 1;
      continue;
    }
    cursor = stop < end && ';}'.includes(text.charAt(stop)) ? stop + 1 : stop;
    const declaration = text.slice(pieceStart, cursor);
    const name = declarationName(declaration);
    pieces.push({ isBarrier: name.length === 0, name, text: declaration });
  }
  return pieces;
}

function movableSegments(
  pieces: ReadonlyArray<Piece>,
  hasConflict: (one: string, other: string) => boolean,
): ReadonlyArray<ReadonlyArray<number>> {
  const segments: number[][] = [];
  let segment: number[] = [];
  let segmentNames: string[] = [];
  for (const [index, { isBarrier, name }] of pieces.entries()) {
    if (isBarrier || segmentNames.some((earlier) => hasConflict(earlier, name))) {
      segments.push(segment);
      segment = [];
      segmentNames = [];
    }
    if (name.length === 0) {
      continue;
    }
    segment.push(index);
    segmentNames.push(name);
  }
  segments.push(segment);
  return segments;
}

function sortedPieces(
  pieces: ReadonlyArray<Piece>,
  segments: ReadonlyArray<ReadonlyArray<number>>,
): ReadonlyArray<Piece> {
  const sorted = [...pieces];
  for (const indexes of segments) {
    const ordered = indexes
      .flatMap((index) => pieces[index] ?? [])
      .toSorted((one, other) => naturalOrder(one.name, other.name));
    for (const [order, index] of indexes.entries()) {
      sorted.splice(index, 1, ...ordered.slice(order, order + 1));
    }
  }
  return sorted;
}

function withCustomNames(pieces: ReadonlyArray<Piece>): ReadonlyArray<Piece> {
  return pieces.map((piece) =>
    piece.name.startsWith(CUSTOM_PROPERTY_PREFIX) ? piece : { ...piece, name: '' },
  );
}

function sortedBlock(text: string, start: number, end: number, isSafe: boolean): string {
  const pieces = blockPieces(text, start, end, isSafe);
  const customSegments = movableSegments(withCustomNames(pieces), () => false);
  const customSorted = sortedPieces(pieces, customSegments);
  const ordered = isSafe
    ? sortedPieces(customSorted, movableSegments(customSorted, propertiesConflict))
    : customSorted;
  return ordered.map((piece) => piece.text).join('');
}

type Piece = { isBarrier: boolean; name: string; text: string };

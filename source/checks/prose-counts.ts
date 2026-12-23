import { measureWords } from '#source/checks/measure-words';

const SPACE_PATTERN = /\s+/gu;
const COUNT_TEXT =
  '(?:three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|[3-9]|1[0-9]|20)';
const KNOWN_SET_TEXT = String.raw`\b(?:all|the|these|those)\s+(?:two|2)`;
const LIMIT_PATTERN =
  /\b(?:at least|at most|every|fewer than|less than|more than|over|under|up to|within)\s+$/iu;
const linkWords = [
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'by',
  'for',
  'from',
  'in',
  'is',
  'of',
  'on',
  'or',
  'per',
  'that',
  'the',
  'to',
  'with',
] as const;
const DESCRIBING_TEXT = String.raw`(?:(?!(?:${linkWords.join('|')})\b)[a-z-]+\s+){0,2}?`;
const COUNTED_PATTERN = new RegExp(
  String.raw`(?<![\w.,-])(?:${KNOWN_SET_TEXT}|\b${COUNT_TEXT})\s+${DESCRIBING_TEXT}(?<thing>[a-z-]*[a-z](?<![isu])s|children|menus|people)\b`,
  'giu',
);

export function countedThings(line: string): ReadonlyArray<string> {
  const counted: string[] = [];
  for (const { 0: phrase, groups, index } of line.matchAll(COUNTED_PATTERN)) {
    if (
      measureWords.has((groups?.thing ?? '').toLowerCase()) ||
      LIMIT_PATTERN.test(line.slice(0, index))
    ) {
      continue;
    }
    counted.push(phrase.replaceAll(SPACE_PATTERN, ' '));
  }
  return counted;
}

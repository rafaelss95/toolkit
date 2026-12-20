const COUNT_TEXT =
  '(?:three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|[3-9]|1[0-9]|20)';
const knownSetText = String.raw`\b(?:all|the|these|those)\s+(?:two|2)`;
const limitPattern =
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
const measureWords = new Set<string>([
  'attempts',
  'bits',
  'bytes',
  'centimeters',
  'characters',
  'days',
  'degrees',
  'digits',
  'gigabytes',
  'grams',
  'hours',
  'inches',
  'kilobytes',
  'letters',
  'levels',
  'lines',
  'megabytes',
  'meters',
  'millimeters',
  'milliseconds',
  'minutes',
  'months',
  'passes',
  'pixels',
  'seconds',
  'spaces',
  'times',
  'tokens',
  'tries',
  'units',
  'weeks',
  'words',
  'years',
]);
const singularWords = [
  'bonus',
  'bus',
  'campus',
  'focus',
  'minus',
  'plus',
  'status',
  'virus',
] as const;
const describingText = String.raw`(?:(?!(?:${linkWords.join('|')})\b)[a-z-]+\s+){0,2}?`;
const countedPattern = new RegExp(
  String.raw`(?<![\w.,-])(?:${knownSetText}|\b${COUNT_TEXT})\s+${describingText}(?<thing>(?!(?:${singularWords.join('|')})\b)[a-z-]*[a-z](?<![is])s|children|people)\b`,
  'giu',
);

export function countedThings(line: string): ReadonlyArray<string> {
  const counted: string[] = [];
  for (const { 0: phrase, groups, index } of line.matchAll(countedPattern)) {
    if (
      measureWords.has((groups?.thing ?? '').toLowerCase()) ||
      limitPattern.test(line.slice(0, index))
    ) {
      continue;
    }
    counted.push(phrase.replaceAll(/\s+/gu, ' '));
  }
  return counted;
}

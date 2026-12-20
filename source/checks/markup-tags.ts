const EXPRESSION_TEXT = String.raw`\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}`;
const VALUE_TEXT = `"[^"]*"|'[^']*'|${EXPRESSION_TEXT}`;
export const ATTRIBUTE_VALUE_PATTERN = new RegExp(VALUE_TEXT, 'gu');
const voidNames = new Set<string>([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'source',
  'track',
  'wbr',
]);
const OPENING_TAG_PATTERN = new RegExp(
  `<(?<name>[A-Za-z][\\w.-]*)\\b(?:${VALUE_TEXT}|[^"'{}>])*>`,
  'gu',
);

export function markupTags(text: string): ReadonlyArray<MarkupTag> {
  return Array.from(text.matchAll(OPENING_TAG_PATTERN), ({ 0: tag, groups, index }) => ({
    end: index + tag.length,
    name: groups?.name ?? '',
    start: index,
    text: tag,
  }));
}

export function tagContent(text: string, { end, name, text: tag }: MarkupTag): string | null {
  if (tag.endsWith('/>') || voidNames.has(name)) {
    return null;
  }
  const samePattern = new RegExp(`<(/?)${name}(?![\\w.-])(?:${VALUE_TEXT}|[^"'{}>])*>`, 'giu');
  samePattern.lastIndex = end;
  let depth = 1;
  for (const { 0: other, 1: slash = '', index } of text.matchAll(samePattern)) {
    if (slash.length > 0) {
      depth -= 1;
    } else if (!other.endsWith('/>')) {
      depth += 1;
    }
    if (depth === 0) {
      return text.slice(end, index);
    }
  }
  return null;
}

export type MarkupTag = { end: number; name: string; start: number; text: string };

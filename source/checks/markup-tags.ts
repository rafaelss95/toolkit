const expressionText = String.raw`\{(?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*\}`;
const valueText = `"[^"]*"|'[^']*'|${expressionText}`;
export const attributeValuePattern = new RegExp(valueText, 'gu');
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
const openingTagPattern = new RegExp(
  `<(?<name>[A-Za-z][\\w.-]*)\\b(?:${valueText}|[^"'{}>])*>`,
  'gu',
);

export function markupTags(text: string): ReadonlyArray<MarkupTag> {
  return Array.from(text.matchAll(openingTagPattern), ({ 0: tag, groups, index }) => ({
    end: index + tag.length,
    name: groups?.name ?? '',
    start: index,
    text: tag,
  }));
}

export function tagContent(text: string, { end, name, text: tag }: MarkupTag): string | null {
  if (tag.endsWith('/>') || voidNames.has(name.toLowerCase())) {
    return null;
  }
  const samePattern = new RegExp(`<(/?)${name}(?![\\w.-])(?:${valueText}|[^"'{}>])*>`, 'giu');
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

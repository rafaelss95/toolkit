const CHARACTER_PATTERN = /[^\n]/gu;
const COMMENT_PATTERN = /\/\*[\s\S]*?\*\//gu;
const GROUP_SPACE_PATTERN = /(?<=\() | (?=\))/gu;
const SPACE_PATTERN = /\s+/gu;

export function blankedStrings(text: string): string {
  let result = '';
  let quote = '';
  for (let index = 0; index < text.length; index += 1) {
    const character = text.charAt(index);
    if (quote.length > 0) {
      result += ' ';
      if (character === quote && text.charAt(index - 1) !== '\\') {
        quote = '';
      }
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      result += ' ';
      continue;
    }
    result += character;
  }
  return result;
}

export function plainValue(value: string): string {
  return withoutComments(blankedStrings(value))
    .replaceAll(SPACE_PATTERN, ' ')
    .replaceAll(GROUP_SPACE_PATTERN, '')
    .trim();
}

export function splitOutsideGroups(text: string, pattern: RegExp): ReadonlyArray<string> {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (const { 0: mark, index } of text.matchAll(pattern)) {
    if (mark === '(') {
      depth += 1;
    } else if (mark === ')') {
      depth -= 1;
    } else if (depth === 0) {
      parts.push(text.slice(start, index));
      start = index + mark.length;
    }
  }
  return [parts, [text.slice(start)]].flat();
}

export function withoutComments(text: string): string {
  return text.replaceAll(COMMENT_PATTERN, (comment) => comment.replaceAll(CHARACTER_PATTERN, ' '));
}

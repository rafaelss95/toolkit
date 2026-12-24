const COMMENT_PATTERN = /\/\*[\s\S]*?\*\//gu;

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

export function withoutComments(text: string): string {
  return text.replaceAll(COMMENT_PATTERN, ' ');
}

const TEXT_LETTER_COUNT = 40;

export function quotedText(text: string): string {
  return text.length > TEXT_LETTER_COUNT ? `"${text.slice(0, TEXT_LETTER_COUNT)}..."` : `"${text}"`;
}

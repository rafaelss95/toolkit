const WORD_PATTERN = /[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+|[A-Z]+|\d+/gu;

export function nameWords(name: string): ReadonlyArray<string> {
  return Array.from(name.matchAll(WORD_PATTERN), ([word]) => word.toLowerCase());
}

export function isSorted(texts: ReadonlyArray<string>): boolean {
  const sortedTexts = texts.toSorted();
  return texts.every((text, index) => text === sortedTexts[index]);
}

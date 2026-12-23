const chunkPattern = /\d+|\D+/gu;
const digitsPattern = /^\d+$/u;

export function naturalOrder(one: string, other: string): number {
  const oneChunks = one.match(chunkPattern) ?? [];
  const otherChunks = other.match(chunkPattern) ?? [];
  for (const [index, oneChunk] of oneChunks.entries()) {
    const otherChunk = otherChunks[index];
    if (otherChunk == null) {
      return 1;
    }
    if (oneChunk === otherChunk) {
      continue;
    }
    if (digitsPattern.test(oneChunk) && digitsPattern.test(otherChunk)) {
      return Number(oneChunk) - Number(otherChunk);
    }
    return oneChunk < otherChunk ? -1 : 1;
  }
  return oneChunks.length === otherChunks.length ? 0 : -1;
}

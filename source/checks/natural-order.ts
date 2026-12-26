import { numberFrom } from '#helpers/parsed-number.js';

const CHUNK_PATTERN = /\d+|\D+/gu;
const DIGITS_PATTERN = /^\d+$/u;

export function naturalOrder(one: string, other: string): number {
  const oneChunks = one.match(CHUNK_PATTERN) ?? [];
  const otherChunks = other.match(CHUNK_PATTERN) ?? [];
  for (const [index, oneChunk] of oneChunks.entries()) {
    const otherChunk = otherChunks[index];
    if (otherChunk == null) {
      return 1;
    }
    if (oneChunk === otherChunk) {
      continue;
    }
    if (DIGITS_PATTERN.test(oneChunk) && DIGITS_PATTERN.test(otherChunk)) {
      return numberFrom(oneChunk) - numberFrom(otherChunk);
    }
    const [firstChunk] = [oneChunk, otherChunk].toSorted();
    return firstChunk === oneChunk ? -1 : 1;
  }
  return oneChunks.length === otherChunks.length ? 0 : -1;
}

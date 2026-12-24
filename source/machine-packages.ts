import { createHash } from 'node:crypto';

const HASH_LENGTH = 16;
const SPACE_PATTERN = /\s+/u;

export function cacheKeys(machine: Machine, wanted: WantedPackages): CacheKeys {
  const prefix = `packages-${hashOf(JSON.stringify(wanted))}-`;
  const state = `${machine.imageVersion}-${hashOf(machine.installedList)}`;
  return { files: `machine-${prefix}${state}`, packages: `${prefix}${state}`, prefix };
}

export function sortedWords(text: string): ReadonlyArray<string> {
  const words = text.split(SPACE_PATTERN).filter((word) => word.length > 0);
  return [...new Set(words)].toSorted();
}

function hashOf(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, HASH_LENGTH);
}

type CacheKeys = { files: string; packages: string; prefix: string };

type Machine = { imageVersion: string; installedList: string };

type WantedPackages = {
  browserVersion: string;
  browsers: ReadonlyArray<string>;
  packages: ReadonlyArray<string>;
};

import { numberOrNull } from '#helpers/parsed-number.js';

const SHARD_PATTERN = /^([1-9]\d*)\/([1-9]\d*)$/u;

export function machineShare(shard: string): MachineShare | null {
  const [, partText, countText] = SHARD_PATTERN.exec(shard) ?? [];
  const count = numberOrNull(countText);
  const part = numberOrNull(partText);
  return part == null || count == null || part > count ? null : { count, index: part - 1 };
}

export function shareOf<T>(
  items: ReadonlyArray<T>,
  { count, index }: MachineShare,
): ReadonlyArray<T> {
  return items.filter((_item, itemIndex) => itemIndex % count === index);
}

export type MachineShare = { count: number; index: number };

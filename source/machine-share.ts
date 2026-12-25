const SHARD_PATTERN = /^([1-9]\d*)\/([1-9]\d*)$/u;

export function machineShare(shard: string): MachineShare | null {
  const [, part, count] = (SHARD_PATTERN.exec(shard) ?? []).map(Number);
  return part == null || count == null || part > count ? null : { count, index: part - 1 };
}

export function shareOf<T>(
  items: ReadonlyArray<T>,
  { count, index }: MachineShare,
): ReadonlyArray<T> {
  return items.filter((_item, itemIndex) => itemIndex % count === index);
}

export type MachineShare = { count: number; index: number };

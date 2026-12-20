import { naturalOrder } from '#source/checks/natural-order';

const itemPattern = /`(?<item>[^`\n]+)`/gu;
const numberPattern = /^-?\d+(?:\.\d+)?$/u;
const listPattern = /`[^`\n]+`(?:, `[^`\n]+`)+,? (?:and|or) `[^`\n]+`/gu;

export function unsortedLists(line: string): ReadonlyArray<UnsortedList> {
  const lists: UnsortedList[] = [];
  for (const [list] of line.matchAll(listPattern)) {
    const items = Array.from(list.matchAll(itemPattern), ({ groups }) => groups?.item ?? '');
    const isNumeric = items.every((item) => numberPattern.test(item));
    const sortedItems = items.toSorted((one, other) =>
      isNumeric
        ? Number(one) - Number(other)
        : naturalOrder(one.toLowerCase(), other.toLowerCase()),
    );
    if (items.join('\n') === sortedItems.join('\n')) {
      continue;
    }
    lists.push({ items, sortedItems });
  }
  return lists;
}

type UnsortedList = { items: ReadonlyArray<string>; sortedItems: ReadonlyArray<string> };

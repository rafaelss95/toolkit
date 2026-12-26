import { numberFrom } from '#helpers/parsed-number.js';
import { naturalOrder } from '#source/checks/natural-order';

const ITEM_PATTERN = /`(?<item>[^`\n]+)`/gu;
const NUMBER_PATTERN = /^-?\d+(?:\.\d+)?$/u;
const LIST_PATTERN = /`[^`\n]+`(?:, `[^`\n]+`)+,? (?:and|or) `[^`\n]+`/gu;

export function unsortedLists(line: string): ReadonlyArray<UnsortedList> {
  const lists: UnsortedList[] = [];
  for (const [list] of line.matchAll(LIST_PATTERN)) {
    const items = Array.from(list.matchAll(ITEM_PATTERN), ({ groups }) => groups?.item ?? '');
    const isNumeric = items.every((item) => NUMBER_PATTERN.test(item));
    const sortedItems = items.toSorted((one, other) =>
      isNumeric
        ? numberFrom(one) - numberFrom(other)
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

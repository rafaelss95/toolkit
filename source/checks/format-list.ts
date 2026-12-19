const PAIR_COUNT = 2;

export function formatList(values: ReadonlyArray<string>): string {
  const [first = '', second = ''] = values;
  if (values.length < PAIR_COUNT) {
    return first;
  } else if (values.length === PAIR_COUNT) {
    return `${first} or ${second}`;
  }
  return `${values.slice(0, -1).join(', ')}, or ${values.at(-1) ?? ''}`;
}

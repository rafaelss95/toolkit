const pairCount = 2;

export function formatList(values: ReadonlyArray<string>): string {
  const [first = '', second = ''] = values;
  if (values.length < pairCount) {
    return first;
  } else if (values.length === pairCount) {
    return `${first} or ${second}`;
  }
  return `${values.slice(0, -1).join(', ')}, or ${values.at(-1) ?? ''}`;
}

export function repeatedValues(values: ReadonlyArray<string>): ReadonlyArray<string> {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];
}

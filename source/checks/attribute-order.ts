export function isAttributeOrder(names: ReadonlyArray<string>): boolean {
  const lowercaseNames = names.map((name) => name.toLowerCase());
  const sortedNames = lowercaseNames.toSorted((one, other) => one.localeCompare(other, 'en'));
  return lowercaseNames.every((name, index) => name === sortedNames[index]);
}

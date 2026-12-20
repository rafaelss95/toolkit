import { LENGTH_PATTERN, propertiesWithTopLevelValue } from '#source/checks/css-text';

const PROPERTY_PATTERN = /font-size|--[a-z-]+-font-size/u;

export function fontSizeProblems(filePath: string, style: string): ReadonlyArray<string> {
  return propertiesWithTopLevelValue(style, PROPERTY_PATTERN, LENGTH_PATTERN).map(
    (property) =>
      `${filePath} sets ${property} with a length, use a font size token such as var(--font-size-16)`,
  );
}

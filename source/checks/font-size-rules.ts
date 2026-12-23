import { lengthPattern, propertiesWithTopLevelValue } from '#source/checks/css-text';

const propertyPattern = /font-size|--[a-z-]+-font-size/u;

export function fontSizeProblems(filePath: string, style: string): ReadonlyArray<string> {
  return propertiesWithTopLevelValue(style, propertyPattern, lengthPattern).map(
    (property) =>
      `${filePath} sets ${property} with a length, use a font size token such as var(--font-size-16)`,
  );
}

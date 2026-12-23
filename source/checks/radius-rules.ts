import { lengthPattern, propertiesWithTopLevelValue } from '#source/checks/css-text';

const propertyPattern = /border(?:-[a-z]+)*-radius|--[a-z-]+-radius/u;

export function radiusProblems(filePath: string, style: string): ReadonlyArray<string> {
  return propertiesWithTopLevelValue(style, propertyPattern, lengthPattern).map(
    (property) =>
      `${filePath} sets ${property} with a length, use a radius token such as var(--radius-16)`,
  );
}

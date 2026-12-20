import { LENGTH_PATTERN, propertiesWithTopLevelValue } from '#source/checks/css-text';

const PROPERTY_PATTERN = /border(?:-[a-z]+)*-radius|--[a-z-]+-radius/u;

export function radiusProblems(filePath: string, style: string): ReadonlyArray<string> {
  return propertiesWithTopLevelValue(style, PROPERTY_PATTERN, LENGTH_PATTERN).map(
    (property) =>
      `${filePath} sets ${property} with a length, use a radius token such as var(--radius-16)`,
  );
}

import { LENGTH_PATTERN, propertiesWithTopLevelValue } from '#source/checks/css-text';

const PROPERTY_PATTERN = /letter-spacing/u;

export function letterSpacingProblems(filePath: string, style: string): ReadonlyArray<string> {
  return propertiesWithTopLevelValue(style, PROPERTY_PATTERN, LENGTH_PATTERN).map(
    (property) =>
      `${filePath} sets ${property} with a length, use a letter spacing token such as var(--letter-spacing-wide)`,
  );
}

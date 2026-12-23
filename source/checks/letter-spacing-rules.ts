import { lengthPattern, propertiesWithTopLevelValue } from '#source/checks/css-text';

const propertyPattern = /letter-spacing/u;

export function letterSpacingProblems(filePath: string, style: string): ReadonlyArray<string> {
  return propertiesWithTopLevelValue(style, propertyPattern, lengthPattern).map(
    (property) =>
      `${filePath} sets ${property} with a length, use a letter spacing token such as var(--letter-spacing-wide)`,
  );
}

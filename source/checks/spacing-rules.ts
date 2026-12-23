import { lengthPattern, propertiesWithTopLevelValue } from '#source/checks/css-text';

const propertyPattern = /(?:row-|column-)?gap|padding(?:-[a-z]+)*|--[a-z-]+-(?:gap|pad)/u;

export function spacingProblems(filePath: string, style: string): ReadonlyArray<string> {
  return propertiesWithTopLevelValue(style, propertyPattern, lengthPattern).map(
    (property) =>
      `${filePath} sets ${property} with a length, use a spacing token such as var(--space-16)`,
  );
}

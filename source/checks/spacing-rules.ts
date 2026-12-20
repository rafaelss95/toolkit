import { LENGTH_PATTERN, propertiesWithTopLevelValue } from '#source/checks/css-text';

const PROPERTY_PATTERN = /(?:row-|column-)?gap|padding(?:-[a-z]+)*|--[a-z-]+-(?:gap|pad)/u;

export function spacingProblems(filePath: string, style: string): ReadonlyArray<string> {
  return propertiesWithTopLevelValue(style, PROPERTY_PATTERN, LENGTH_PATTERN).map(
    (property) =>
      `${filePath} sets ${property} with a length, use a spacing token such as var(--space-16)`,
  );
}

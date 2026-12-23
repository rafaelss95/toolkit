import { propertiesWithTopLevelValue } from '#source/checks/css-text';

const propertyPattern = /(?:animation|transition)(?:-delay|-duration)?/u;
const timePattern = /(?<![\w.-])-?\d*\.?\d+m?s\b/u;

export function durationProblems(filePath: string, style: string): ReadonlyArray<string> {
  return propertiesWithTopLevelValue(style, propertyPattern, timePattern).map(
    (property) =>
      `${filePath} sets ${property} with a time, use a duration token such as var(--duration-250)`,
  );
}

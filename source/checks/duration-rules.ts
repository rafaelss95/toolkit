import { propertiesWithTopLevelValue } from '#source/checks/css-text';

const PROPERTY_PATTERN = /(?:animation|transition)(?:-delay|-duration)?/u;
const TIME_PATTERN = /(?<![\w.-])-?\d*\.?\d+m?s\b/u;

export function durationProblems(filePath: string, style: string): ReadonlyArray<string> {
  return propertiesWithTopLevelValue(style, PROPERTY_PATTERN, TIME_PATTERN).map(
    (property) =>
      `${filePath} sets ${property} with a time, use a duration token such as var(--duration-250)`,
  );
}

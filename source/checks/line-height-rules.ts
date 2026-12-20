import { propertiesWithTopLevelValue } from '#source/checks/css-text';

const NUMBER_PATTERN = /(?<![\w.-])-?\d*\.?\d+/u;
const PROPERTY_PATTERN = /line-height|--[a-z-]+-line-height/u;

export function lineHeightProblems(filePath: string, style: string): ReadonlyArray<string> {
  return propertiesWithTopLevelValue(style, PROPERTY_PATTERN, NUMBER_PATTERN).map(
    (property) =>
      `${filePath} sets ${property} with a number, use a line height token such as var(--line-height-normal)`,
  );
}

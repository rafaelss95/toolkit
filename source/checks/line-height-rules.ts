import { propertiesWithTopLevelValue } from '#source/checks/css-text';

const numberPattern = /(?<![\w.-])-?\d*\.?\d+/u;
const propertyPattern = /line-height|--[a-z-]+-line-height/u;

export function lineHeightProblems(filePath: string, style: string): ReadonlyArray<string> {
  return propertiesWithTopLevelValue(style, propertyPattern, numberPattern).map(
    (property) =>
      `${filePath} sets ${property} with a number, use a line height token such as var(--line-height-normal)`,
  );
}

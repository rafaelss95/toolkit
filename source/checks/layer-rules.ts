import { propertiesWithTopLevelValue } from '#source/checks/css-text';

const layerNumberPattern = /(?<![\w.-])-?\d*[1-9]\d*/u;
const propertyPattern = /z-index|--[a-z-]+-layer/u;

export function layerProblems(filePath: string, style: string): ReadonlyArray<string> {
  return propertiesWithTopLevelValue(style, propertyPattern, layerNumberPattern).map(
    (property) =>
      `${filePath} sets ${property} with a number, use a layer token such as var(--layer-raised)`,
  );
}

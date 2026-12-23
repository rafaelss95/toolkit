import { propertiesWithTopLevelValue } from '#source/checks/css-text';

const LAYER_NUMBER_PATTERN = /(?<![\w.-])-?\d*[1-9]\d*/u;
const PROPERTY_PATTERN = /z-index|--[a-z-]+-layer/u;

export function layerProblems(filePath: string, style: string): ReadonlyArray<string> {
  return propertiesWithTopLevelValue(style, PROPERTY_PATTERN, LAYER_NUMBER_PATTERN).map(
    (property) =>
      `${filePath} sets ${property} with a number, use a layer token such as var(--layer-raised)`,
  );
}

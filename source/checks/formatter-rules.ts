import { isOxfmtConfigurationFile, isPrettierConfigurationFile } from '#source/checks/file-kinds';
import { isRecord } from '#source/json-values';

export function formatterOptionProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isOxfmtConfigurationFile(filePath) && !isPrettierConfigurationFile(filePath)) {
    return [];
  }
  const options: unknown = JSON.parse(text);
  const { objectWrap = null, singleQuote: isSingleQuote = null } = isRecord(options) ? options : {};
  const problems: string[] = [];
  if (isSingleQuote !== true) {
    problems.push(`${filePath} lets the formatter write double quotes`);
  }
  if (objectWrap !== 'collapse') {
    problems.push(`${filePath} lets the formatter keep an object wrapped the way it was typed`);
  }
  return problems;
}

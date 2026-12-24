import {
  isOxfmtConfigurationFile,
  isPackageJsonFile,
  isPrettierConfigurationFile,
} from '#source/checks/file-kinds';
import { jsonRecord, listAt } from '#source/json-values';

const FORMAT_CHECK_PATTERN = /\btoolkit(?:\.js)? (?:check\b|format --check\b)/u;
const styleFilePatterns = ['*.astro', '*.css'] as const;

export function formatterOptionProblems(filePath: string, text: string): ReadonlyArray<string> {
  const isOxfmtFile = isOxfmtConfigurationFile(filePath);
  if (!isOxfmtFile && !isPrettierConfigurationFile(filePath)) {
    return [];
  }
  const options = jsonRecord(text) ?? {};
  const ignoredPatterns = listAt(options, ['ignorePatterns']);
  const problems: string[] = [];
  if (options.singleQuote !== true) {
    problems.push(`${filePath} lets the formatter write double quotes`);
  }
  if (options.objectWrap !== 'collapse') {
    problems.push(`${filePath} lets the formatter keep an object wrapped the way it was typed`);
  }
  if (isOxfmtFile && !styleFilePatterns.every((pattern) => ignoredPatterns.includes(pattern))) {
    problems.push(`${filePath} lets the formatter change CSS blank lines`);
  }
  return problems;
}

export function formatterScriptProblems(filePath: string, text: string): ReadonlyArray<string> {
  return isPackageJsonFile(filePath) && !FORMAT_CHECK_PATTERN.test(text)
    ? [`${filePath} does not check the format, run toolkit check in a script`]
    : [];
}

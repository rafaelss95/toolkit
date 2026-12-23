import { isAstroFile, isScriptFile, relativePath } from '#source/checks/file-kinds';
import { scriptTexts } from '#source/checks/syntax-tree';

const CLASS_TOKEN_PATTERN = /(?:^|[\s()+,>\]~])[\w-]*\.[A-Za-z]/u;
const hiddenElementNames = new Set<string>(['a', 'canvas', 'link', 'script', 'style']);
const MADE_ELEMENT_PATTERN = /\bcreateElement\(\s*['"`](?<name>[\w-]+)/gu;
const MARKUP_TEXT_PATTERN = /\.(?:innerHTML|outerHTML)\s*\+?=(?!=)|\.insertAdjacentHTML\(/u;
const OTHER_LOOKUP_PATTERN = /\.(?<name>getElementsByClassName|getElementsByTagName)\(/gu;
const PAGE_FOLDER = 'src/';
const SELECTOR_PATTERN =
  /\.(?:closest|matches|querySelector(?:All)?)\(\s*(?<quote>['"`])(?<selector>.*?)\k<quote>/gsu;

export function scriptElementProblems(
  root: string,
  filePath: string,
  text: string,
): ReadonlyArray<string> {
  if (
    !relativePath(root, filePath).startsWith(PAGE_FOLDER) ||
    (!isAstroFile(filePath) && !isScriptFile(filePath))
  ) {
    return [];
  }
  const script = scriptTexts(filePath, text)
    .map((section) => section.text)
    .join('\n');
  return [lookupProblems(filePath, script), madeElementProblems(filePath, script)].flat();
}

function lookupProblems(filePath: string, script: string): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const { groups } of script.matchAll(SELECTOR_PATTERN)) {
    const selector = groups?.selector ?? '';
    if (!CLASS_TOKEN_PATTERN.test(selector)) {
      continue;
    }
    problems.push(`${filePath} looks for ${selector} by its class, use a data-part`);
  }
  for (const { groups } of script.matchAll(OTHER_LOOKUP_PATTERN)) {
    problems.push(`${filePath} uses ${groups?.name ?? ''}, use querySelector with a data-part`);
  }
  return problems;
}

function madeElementProblems(filePath: string, script: string): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const { groups } of script.matchAll(MADE_ELEMENT_PATTERN)) {
    const name = groups?.name ?? '';
    if (hiddenElementNames.has(name)) {
      continue;
    }
    problems.push(`${filePath} makes a <${name}> in a script, clone it from a <template>`);
  }
  if (MARKUP_TEXT_PATTERN.test(script)) {
    problems.push(`${filePath} writes markup as text in a script, clone it from a <template>`);
  }
  return problems;
}

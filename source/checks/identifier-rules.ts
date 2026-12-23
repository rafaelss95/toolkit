import type { SourceText } from '#source/checks/files';
import { blankedStrings } from '#source/checks/css-text';
import { isCssFile, isMarkupFile, isScriptWithCommonModuleFile } from '#source/checks/file-kinds';

const HASH_NAME_PATTERN = /(?:^|[^-\w#])#([A-Za-z_][\w-]*)/gu;
const ID_ATTRIBUTE_PATTERN = /(?<![\w-])id="([^"]+)"/gu;
const ID_QUERY_PATTERN = /querySelector(?:All)?\(\s*[`'"]#([A-Za-z_][\w-]*)/gu;
const SPACE_PATTERN = /\s+/u;
const ELEMENT_LOOKUP = ['getElement', 'ById('].join('');
const HEX_COLOR_PATTERN = /^(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/iu;
const PAGE_ANCHOR_REFERENCE_PATTERN = /["'`]\/(?:[a-z0-9-]+\/)*#([a-z][a-z0-9-]*)["'`]/gu;
const REFERENCE_PATTERN =
  /\b(?:aria-controls|aria-describedby|aria-errormessage|aria-labelledby|for)="([^"]*)"/gu;
const SKIP_LINK_TARGET = 'content';
const SVG_REFERENCE_PATTERN = /(?:href="#|url\(#)([A-Za-z_][\w-]*)/gu;

export function identifierProblems(sourceTexts: ReadonlyArray<SourceText>): ReadonlyArray<string> {
  const files = sourceTexts.filter(
    ({ filePath }) =>
      isMarkupFile(filePath) || isScriptWithCommonModuleFile(filePath) || isCssFile(filePath),
  );
  const allowed = referencedIdentifiers(files);
  return files.flatMap((file) => fileIdentifierProblems(file, allowed));
}

function fileIdentifierProblems(
  file: SourceText,
  allowed: ReadonlySet<string>,
): ReadonlyArray<string> {
  const problems = isMarkupFile(file.filePath) ? [...markupIdProblems(file, allowed)] : [];
  if (file.text.includes(ELEMENT_LOOKUP)) {
    problems.push(`${file.filePath} uses ${ELEMENT_LOOKUP.slice(0, -1)}`);
  }
  for (const [, name = ''] of file.text.matchAll(ID_QUERY_PATTERN)) {
    if (allowed.has(name)) {
      continue;
    }
    problems.push(`${file.filePath} selects #${name}`);
  }
  if (isCssFile(file.filePath)) {
    problems.push(...styleIdentifierProblems(file, allowed));
  }
  return problems;
}

function markupIdProblems(file: SourceText, allowed: ReadonlySet<string>): ReadonlyArray<string> {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const [, name = ''] of file.text.matchAll(ID_ATTRIBUTE_PATTERN)) {
    if (seen.has(name)) {
      problems.push(`${file.filePath} gives ${name} an id more than once`);
    }
    seen.add(name);
    if (allowed.has(name)) {
      continue;
    }
    problems.push(`${file.filePath} gives ${name} an id`);
  }
  return problems;
}

function referencedIdentifiers(files: ReadonlyArray<SourceText>): ReadonlySet<string> {
  const allowed = new Set<string>([SKIP_LINK_TARGET]);
  for (const file of files) {
    for (const [, value = ''] of file.text.matchAll(REFERENCE_PATTERN)) {
      for (const name of value.split(SPACE_PATTERN)) {
        allowed.add(name);
      }
    }
    for (const [, name = ''] of file.text.matchAll(SVG_REFERENCE_PATTERN)) {
      allowed.add(name);
    }
    for (const [, name = ''] of file.text.matchAll(PAGE_ANCHOR_REFERENCE_PATTERN)) {
      allowed.add(name);
    }
  }
  return allowed;
}

function styleIdentifierProblems(
  file: SourceText,
  allowed: ReadonlySet<string>,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const [, name = ''] of blankedStrings(file.text).matchAll(HASH_NAME_PATTERN)) {
    if (allowed.has(name) || HEX_COLOR_PATTERN.test(name)) {
      continue;
    }
    problems.push(`${file.filePath} selects #${name}`);
  }
  return problems;
}

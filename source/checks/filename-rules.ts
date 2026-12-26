import { isAstroFile, relativePath } from '#source/checks/file-kinds';

const caseCheckedRootNames = new Set<string>([
  'docs',
  'public',
  'scripts',
  'source',
  'src',
  'tests',
]);
const componentFolders = ['src/components/', 'src/layouts/', 'src/sections/'] as const;
const DIALOG_NAME_PATTERN = /^.+Dialog$/u;
const EXTENSIONS_PATTERN = /(?:\.[A-Za-z0-9]+)+$/u;
const englishCheckedRootNames = new Set<string>(['public', 'source', 'src']);
const KEBAB_CASE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const PASCAL_CASE_PATTERN = /^[A-Z][A-Za-z0-9]*$/u;
const PLATFORM_FILE_PATTERN = /(?:^|\/)public\/_headers$/u;
const PORTUGUESE_PREPOSITION_PATTERN = /[-_](?:da|das|de|do|dos|para)[-_.]/iu;
const ROUTE_FOLDER = 'src/pages/';
const ROUTE_SEGMENT_PATTERN = /^(?:\[(?:\.\.\.)?[a-z][a-zA-Z0-9]*\]|[a-z0-9]+(?:-[a-z0-9]+)*)$/u;

export function filenameProblems(
  root: string,
  filePaths: ReadonlyArray<string>,
): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const filePath of filePaths) {
    const path = relativePath(root, filePath);
    if (PLATFORM_FILE_PATTERN.test(path)) {
      continue;
    }
    const segments = path.split('/');
    const [rootName = ''] = segments;
    if (!caseCheckedRootNames.has(rootName)) {
      continue;
    }
    const caseProblem = caseProblemFor(path, segments);
    if (caseProblem != null) {
      problems.push(caseProblem);
    }
    const baseName = segments.at(-1) ?? path;
    if (
      !englishCheckedRootNames.has(rootName) ||
      path.startsWith(ROUTE_FOLDER) ||
      !PORTUGUESE_PREPOSITION_PATTERN.test(baseName)
    ) {
      continue;
    }
    problems.push(`${path} must name the file in English`);
  }
  return problems;
}

function fileNameProblem(
  path: string,
  fileName: string,
  isComponent: boolean,
  segmentPattern: RegExp,
): string | null {
  const filePattern = isComponent ? PASCAL_CASE_PATTERN : segmentPattern;
  if (fileName.length > 0 && !filePattern.test(fileName)) {
    return isComponent
      ? `${path} must name the component in PascalCase`
      : `${path} must use kebab-case`;
  }
  if (isComponent && DIALOG_NAME_PATTERN.test(fileName)) {
    return `${path} must not end its name with Dialog, name the operation`;
  }
  return null;
}

function caseProblemFor(path: string, segments: ReadonlyArray<string>): string | null {
  const names = segments.map((segment) =>
    segment.startsWith('.') ? '' : segment.replace(EXTENSIONS_PATTERN, ''),
  );
  const isComponent =
    isAstroFile(path) && componentFolders.some((folder) => path.startsWith(folder));
  const segmentPattern = path.startsWith(ROUTE_FOLDER) ? ROUTE_SEGMENT_PATTERN : KEBAB_CASE_PATTERN;
  const fileProblem = fileNameProblem(path, names.at(-1) ?? '', isComponent, segmentPattern);
  if (fileProblem != null) {
    return fileProblem;
  }
  const isFolderValid = names
    .slice(1, -1)
    .every((folderName) => folderName.length === 0 || segmentPattern.test(folderName));
  return isFolderValid ? null : `${path} must use kebab-case folder names`;
}

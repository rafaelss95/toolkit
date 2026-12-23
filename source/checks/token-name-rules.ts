import type { SourceText } from '#source/checks/files';
import { relativePath } from '#source/checks/file-kinds';
import { styleSources } from '#source/checks/style-sources';
import { jsonRecord } from '#source/json-values';

const commonWords = new Set<string>([
  'app',
  'background',
  'border',
  'button',
  'card',
  'color',
  'font',
  'icon',
  'line',
  'page',
  'shadow',
  'space',
  'surface',
  'text',
  'web',
]);
const PACKAGE_FILE_NAME = 'package.json';
const SCOPE_PATTERN = /^@[^/]+\//u;
const TOKEN_PATTERN = /(?:@property\s+|^|[\s;{])(?<name>--[a-z0-9-]+)\s*(?::|\{)/giu;

export function tokenNameProblems(
  root: string,
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlyArray<string> {
  const prefixes = projectPrefixes(root, sourceTexts);
  const problems = new Set<string>();
  for (const { filePath, text } of styleSources(sourceTexts)) {
    for (const { groups } of text.matchAll(TOKEN_PATTERN)) {
      const name = groups?.name ?? '';
      const prefix = prefixes.find((projectPrefix) => name.startsWith(projectPrefix));
      if (prefix == null) {
        continue;
      }
      problems.add(
        `${filePath} names ${name} after the project, write --${name.slice(prefix.length)}`,
      );
    }
  }
  return [...problems];
}

function projectPrefixes(
  root: string,
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlyArray<string> {
  const file = sourceTexts.find(
    ({ filePath }) => relativePath(root, filePath) === PACKAGE_FILE_NAME,
  );
  const manifest = file == null ? null : jsonRecord(file.text);
  const fullName = typeof manifest?.name === 'string' ? manifest.name : '';
  const name = fullName.replace(SCOPE_PATTERN, '');
  const [firstWord = ''] = name.split('-');
  const names = new Set([name, commonWords.has(firstWord) ? name : firstWord]);
  return [...names].flatMap((projectName) =>
    projectName.length === 0 ? [] : [`--${projectName}-`],
  );
}

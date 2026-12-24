import typescript from 'typescript';
import { isBrowserStorageFile, relativePath } from '#source/checks/file-kinds';
import { descendants, parsedSource, scriptTexts } from '#source/checks/syntax-tree';
import { configuration } from '#source/configuration';

const SITE_FOLDER = 'src/';
const STORAGE_NAME = 'localStorage';

export function browserStorageProblems(
  root: string,
  filePath: string,
  text: string,
): ReadonlyArray<string> {
  const path = relativePath(root, filePath);
  if (!path.startsWith(SITE_FOLDER) || isBrowserStorageFile(path)) {
    return [];
  }
  return scriptTexts(path, text).some((script) =>
    descendants(parsedSource(path, script.text, script.kind)).some(
      (node) => typescript.isIdentifier(node) && node.text === STORAGE_NAME,
    ),
  )
    ? [`${path} uses ${STORAGE_NAME}, go through ${configuration().browserStorageFile}`]
    : [];
}

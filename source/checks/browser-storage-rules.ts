import typescript from 'typescript';
import { isBrowserStorageFile, relativePath } from '#source/checks/file-kinds';
import { scriptTexts, parsedSource } from '#source/checks/syntax-tree';
import { configuration } from '#source/configuration';

const siteFolder = 'src/';
const storageName = 'localStorage';

export function browserStorageProblems(
  root: string,
  filePath: string,
  text: string,
): ReadonlyArray<string> {
  const path = relativePath(root, filePath);
  if (!path.startsWith(siteFolder) || isBrowserStorageFile(path)) {
    return [];
  }
  return scriptTexts(path, text).some((script) =>
    isStorageRead(parsedSource(path, script.text, script.kind)),
  )
    ? [`${path} uses ${storageName}, go through ${configuration().browserStorageFile}`]
    : [];
}

function isStorageRead(node: typescript.Node): boolean {
  if (typescript.isIdentifier(node) && node.text === storageName) {
    return true;
  }
  return typescript.forEachChild(node, isStorageRead) ?? false;
}

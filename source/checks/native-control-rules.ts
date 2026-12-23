import { isAstroFile, relativePath } from '#source/checks/file-kinds';
import { markupTags } from '#source/checks/markup-tags';

const componentFolder = 'src/components/';
const controlNames = new Set<string>(['button', 'input', 'select', 'textarea']);
const pageFolder = 'src/';

export function nativeControlProblems(
  root: string,
  filePath: string,
  text: string,
): ReadonlyArray<string> {
  const path = relativePath(root, filePath);
  if (!isAstroFile(filePath) || !path.startsWith(pageFolder) || path.startsWith(componentFolder)) {
    return [];
  }
  const names = new Set<string>();
  for (const { name } of markupTags(text)) {
    if (!controlNames.has(name)) {
      continue;
    }
    names.add(name);
  }
  return Array.from(
    names,
    (name) => `${filePath} writes a <${name}> of its own, use a component of ${componentFolder}`,
  );
}

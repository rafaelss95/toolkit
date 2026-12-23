import { isAstroFile, relativePath } from '#source/checks/file-kinds';
import { markupTags } from '#source/checks/markup-tags';

const COMPONENT_FOLDER = 'src/components/';
const controlNames = new Set<string>(['button', 'input', 'select', 'textarea']);
const PAGE_FOLDER = 'src/';

export function nativeControlProblems(
  root: string,
  filePath: string,
  text: string,
): ReadonlyArray<string> {
  const path = relativePath(root, filePath);
  if (
    !isAstroFile(filePath) ||
    !path.startsWith(PAGE_FOLDER) ||
    path.startsWith(COMPONENT_FOLDER)
  ) {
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
    (name) => `${filePath} writes a <${name}> of its own, use a component of ${COMPONENT_FOLDER}`,
  );
}

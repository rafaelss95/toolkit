import { isAstroFile } from '#source/checks/file-kinds';
import { markupTags } from '#source/checks/markup-tags';

const DIALOG_NAME_PATTERN = /^(?:dialog|\w*Dialog)$/u;

export function componentDialogProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isAstroFile(filePath)) {
    return [];
  }
  const dialogCount = markupTags(text).filter(({ name }) => DIALOG_NAME_PATTERN.test(name)).length;
  return dialogCount > 1
    ? [`${filePath} holds ${String(dialogCount)} dialogs, give each one a component of its own`]
    : [];
}

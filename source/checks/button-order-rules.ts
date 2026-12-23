import type { MarkupTag } from '#source/checks/markup-tags';
import { isMarkupFile, isTsxFile } from '#source/checks/file-kinds';
import { markupTags, tagContent } from '#source/checks/markup-tags';

const BUTTON_NAME_PATTERN = /^(?:button|\w*Button)$/u;
const MAIN_PATTERN = /=\{\s*\w+\.(?:DANGER|PRIMARY)\s*\}/u;
const MAXIMUM_WRAPPER_COUNT = 2;
const SECONDARY_PATTERN = /=\{\s*\w+\.SECONDARY\s*\}/u;

export function buttonOrderProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isMarkupFile(filePath) && !isTsxFile(filePath)) {
    return [];
  }
  const tags = markupTags(text);
  const buttons = tags.filter(({ name }) => BUTTON_NAME_PATTERN.test(name));
  const mainTags = buttons.filter((tag) => MAIN_PATTERN.test(tag.text));
  const problems: string[] = [];
  for (const secondary of buttons) {
    if (
      !SECONDARY_PATTERN.test(secondary.text) ||
      !mainTags.some((main) => main.start < secondary.start && areNear(text, tags, main, secondary))
    ) {
      continue;
    }
    const lineNumber = text.slice(0, secondary.start).split('\n').length;
    problems.push(
      `${filePath}:${String(lineNumber)} puts the secondary button after the primary one, write it first`,
    );
  }
  return problems;
}

function areNear(
  text: string,
  tags: ReadonlyArray<MarkupTag>,
  main: MarkupTag,
  secondary: MarkupTag,
): boolean {
  const mainParents = parentsOf(text, tags, main);
  const secondaryParents = parentsOf(text, tags, secondary);
  const shared = mainParents.findIndex((parent) => secondaryParents.includes(parent));
  return (
    shared !== -1 &&
    shared < MAXIMUM_WRAPPER_COUNT &&
    secondaryParents.indexOf(mainParents[shared] ?? main) < MAXIMUM_WRAPPER_COUNT
  );
}

function parentsOf(
  text: string,
  tags: ReadonlyArray<MarkupTag>,
  child: MarkupTag,
): ReadonlyArray<MarkupTag> {
  const parents: MarkupTag[] = [];
  for (const tag of tags) {
    if (tag.start >= child.start) {
      break;
    }
    const content = tagContent(text, tag) ?? '';
    if (tag.end + content.length >= child.end) {
      parents.unshift(tag);
    }
  }
  return parents;
}

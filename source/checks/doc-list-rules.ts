import type { SourceText } from '#source/checks/files';
import { isMarkdownFile, relativePath } from '#source/checks/file-kinds';

const BLOCK_GAP_PATTERN = /\n\s*\n/u;
const CHARACTER_PATTERN = /[^\n]/gu;
const CODE_BLOCK_PATTERN = /^```.*?^```/gmsu;
const DOC_FOLDER = 'docs/';
const LINK_PATTERN = /\[([^\]]*)\]\([^)]*\)/gu;
const LIST_END = '<!-- /docs -->';
const LIST_PATTERN = /^<!-- docs -->$.*?^<!-- \/docs -->$/msu;
const LIST_START = '<!-- docs -->';
const LIST_START_PATTERN = /^<!-- docs -->$/mu;
const OTHER_BLOCK_PATTERN = /^(?:[#<>|]|```|[-*] |\d+\. )/u;
const README_PATH = 'README.md';
const SENTENCE_PATTERN = /^.+?(?=[!.?](?:\s|$))/u;
const SPACE_PATTERN = /\s+/gu;
const TITLE_PATTERN = /^# (.+)$/u;

export function docListProblems(
  root: string,
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlyArray<string> {
  const readme = listedReadme(root, sourceTexts);
  if (readme == null) {
    return [];
  }
  if (!LIST_PATTERN.test(withoutCodeBlocks(readme.text))) {
    return [`${README_PATH} starts the list of the docs and never ends it, add ${LIST_END}`];
  }
  return docSummaries(root, sourceTexts).flatMap(({ path, sentence, title }) =>
    sentence == null || title == null
      ? [
          `${path} needs a title and, right below it, a sentence that says what it covers, for the list of the docs in ${README_PATH}`,
        ]
      : [],
  );
}

export function outdatedReadme(
  root: string,
  sourceTexts: ReadonlyArray<SourceText>,
): SourceText | null {
  const readme = listedReadme(root, sourceTexts);
  const match = LIST_PATTERN.exec(withoutCodeBlocks(readme?.text ?? ''));
  if (readme == null || match == null || docListProblems(root, sourceTexts).length > 0) {
    return null;
  }
  const [oldList] = match;
  const items = docSummaries(root, sourceTexts)
    .map(({ path, sentence, title }) => `- [${title ?? ''}](${path}): ${sentence ?? ''}`)
    .toSorted();
  const list = [LIST_START, items.join('\n'), LIST_END].join('\n\n');
  const start = readme.text.slice(0, match.index);
  const end = readme.text.slice(match.index + oldList.length);
  const text = [start, list, end].join('');
  return text === readme.text ? null : { ...readme, text };
}

function docSummaries(
  root: string,
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlyArray<DocSummary> {
  const summaries: DocSummary[] = [];
  for (const { filePath, text } of sourceTexts) {
    const path = relativePath(root, filePath);
    if (!path.startsWith(DOC_FOLDER) || !isMarkdownFile(path)) {
      continue;
    }
    const [heading = '', introduction = ''] = text.trim().split(BLOCK_GAP_PATTERN);
    const [, title = null] = TITLE_PATTERN.exec(heading) ?? [];
    summaries.push({ path, sentence: firstSentence(introduction), title });
  }
  return summaries;
}

function firstSentence(block: string): string | null {
  if (OTHER_BLOCK_PATTERN.test(block)) {
    return null;
  }
  const paragraph = block.replaceAll(LINK_PATTERN, '$1').replaceAll(SPACE_PATTERN, ' ');
  const [sentence = null] = SENTENCE_PATTERN.exec(paragraph) ?? [];
  return sentence;
}

function listedReadme(root: string, sourceTexts: ReadonlyArray<SourceText>): SourceText | null {
  const readme = sourceTexts.find(({ filePath }) => relativePath(root, filePath) === README_PATH);
  return readme != null && LIST_START_PATTERN.test(withoutCodeBlocks(readme.text)) ? readme : null;
}

function withoutCodeBlocks(text: string): string {
  return text.replaceAll(CODE_BLOCK_PATTERN, (code) =>
    code.replaceAll(CHARACTER_PATTERN, (character) => ' '.repeat(character.length)),
  );
}

type DocSummary = { path: string; sentence: string | null; title: string | null };

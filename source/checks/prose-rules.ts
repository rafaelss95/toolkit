import { isMarkdownFile } from '#source/checks/file-kinds';
import { countedThings } from '#source/checks/prose-counts';
import { unsortedLists } from '#source/checks/prose-lists';

const BLOCK_GAP_PATTERN = /\n\s*\n|\n(?=\s*(?:[-*]|\d+\.)\s)/u;
const CHARACTER_PATTERN = /[^\n]/gu;
const CODE_BLOCK_PATTERN = /^```.*?^```/gmsu;
const ENTITY_PATTERN = /&#?\w+;/gu;
const SPACE_PATTERN = /\s+/gu;
const FENCE_PATTERN = /^```.*?^```|^<!--.*?-->|(?<=\s)<!--.*?-->/gmsu;
const CODE_PATTERN = /^```.*?^```|`[^`]*`|<!--.*?-->/gmsu;
const EM_DASH_CODE_POINT = 0x20_14;
const EM_DASH = String.fromCodePoint(EM_DASH_CODE_POINT);
const EMPHASIS_PATTERN = /[\p{L}\d,] (?:\*\*[^*]+\*\*|__[^_]+__)/u;
const LINK_ADDRESS_PATTERN = /\]\([^)]*\)|https?:\S+/gu;
const LOUD_WORD_PATTERN = /[\p{Ll}\d,] (?:ALWAYS|MUST|NEVER|NOT|NUNCA|NÃO|ONLY|SEMPRE|SOMENTE)\b/u;
export const MAXIMUM_PARAGRAPH_LENGTH_IN_CHARACTERS = 500;
const OTHER_BLOCK_PATTERN = /^\s*(?:#|\||>|<|\[[^\]]+\]:)/u;
const START_LENGTH_IN_CHARACTERS = 40;

export function proseProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isMarkdownFile(filePath)) {
    return [];
  }
  const problems: string[] = [];
  const withoutCode = text.replaceAll(CODE_PATTERN, (code) =>
    code.replaceAll(CHARACTER_PATTERN, 'x'),
  );
  const lines = withoutCode.replaceAll(LINK_ADDRESS_PATTERN, ']').split('\n');
  const codeLines = text
    .replaceAll(FENCE_PATTERN, (code) => code.replaceAll(CHARACTER_PATTERN, ' '))
    .split('\n');
  for (const [index, line] of lines.entries()) {
    const place = `${filePath}:${String(index + 1)}`;
    if (line.includes(EM_DASH)) {
      problems.push(`${place} uses an em dash, write two sentences or a comma`);
    }
    if (line.replaceAll(ENTITY_PATTERN, '').includes(';')) {
      problems.push(`${place} joins two sentences with a semicolon, write two sentences`);
    }
    if (EMPHASIS_PATTERN.test(line)) {
      problems.push(`${place} puts bold in the middle of a sentence`);
    }
    if (LOUD_WORD_PATTERN.test(line)) {
      problems.push(`${place} shouts a word in capitals`);
    }
    for (const counted of countedThings(line)) {
      problems.push(`${place} counts "${counted}", drop the number, because it gets old`);
    }
    for (const { items, sortedItems } of unsortedLists(codeLines[index] ?? '')) {
      problems.push(
        `${place} lists ${items.join(', ')} out of order, write ${sortedItems.join(', ')}`,
      );
    }
  }
  return [problems, longParagraphProblems(filePath, text)].flat();
}

function longParagraphProblems(filePath: string, text: string): ReadonlyArray<string> {
  const problems: string[] = [];
  const blocks = text.replaceAll(CODE_BLOCK_PATTERN, '').split(BLOCK_GAP_PATTERN);
  for (const block of blocks) {
    const paragraph = block.trim().replaceAll(SPACE_PATTERN, ' ');
    if (
      OTHER_BLOCK_PATTERN.test(paragraph) ||
      paragraph.length <= MAXIMUM_PARAGRAPH_LENGTH_IN_CHARACTERS
    ) {
      continue;
    }
    problems.push(
      `${filePath} has a paragraph of ${String(paragraph.length)} characters, split it into parts of at most ${String(MAXIMUM_PARAGRAPH_LENGTH_IN_CHARACTERS)}, "${paragraph.slice(0, START_LENGTH_IN_CHARACTERS)}"`,
    );
  }
  return problems;
}

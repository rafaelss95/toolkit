import { isMarkdownFile } from '#source/checks/file-kinds';
import { countedThings } from '#source/checks/prose-counts';
import { unsortedLists } from '#source/checks/prose-lists';

const fencePattern = /^```.*?^```|^<!--.*?-->|(?<=\s)<!--.*?-->/gmsu;
const codePattern = /^```.*?^```|`[^`]*`|<!--.*?-->/gmsu;
const EM_DASH_CODE_POINT = 0x20_14;
const emDash = String.fromCodePoint(EM_DASH_CODE_POINT);
const emphasisPattern = /[\p{L}\d,] (?:\*\*[^*]+\*\*|__[^_]+__)/u;
const linkAddressPattern = /\]\([^)]*\)|https?:\S+/gu;
const loudWordPattern = /[\p{Ll}\d,] (?:ALWAYS|MUST|NEVER|NOT|NUNCA|NÃO|ONLY|SEMPRE|SOMENTE)\b/u;
const MAXIMUM_PARAGRAPH_LENGTH_IN_CHARACTERS = 500;
const otherBlockPattern = /^\s*(?:#|\||>|<|\[[^\]]+\]:)/u;
const START_LENGTH_IN_CHARACTERS = 40;

export function proseProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isMarkdownFile(filePath)) {
    return [];
  }
  const problems: string[] = [];
  const withoutCode = text.replaceAll(codePattern, (code) => code.replaceAll(/[^\n]/gu, 'x'));
  const lines = withoutCode.replaceAll(linkAddressPattern, ']').split('\n');
  const codeLines = text
    .replaceAll(fencePattern, (code) => code.replaceAll(/[^\n]/gu, ' '))
    .split('\n');
  for (const [index, line] of lines.entries()) {
    const place = `${filePath}:${String(index + 1)}`;
    if (line.includes(emDash)) {
      problems.push(`${place} uses an em dash, write two sentences or a comma`);
    }
    if (line.replaceAll(/&#?\w+;/gu, '').includes(';')) {
      problems.push(`${place} joins two sentences with a semicolon, write two sentences`);
    }
    if (emphasisPattern.test(line)) {
      problems.push(`${place} puts bold in the middle of a sentence`);
    }
    if (loudWordPattern.test(line)) {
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
  const blocks = text.replaceAll(/^```.*?^```/gmsu, '').split(/\n\s*\n|\n(?=\s*(?:[-*]|\d+\.)\s)/u);
  for (const block of blocks) {
    const paragraph = block.trim().replaceAll(/\s+/gu, ' ');
    if (
      otherBlockPattern.test(paragraph) ||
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

import { isAbbreviationCheckedFile, isCopyFile, normalizedPath } from '#source/checks/file-kinds';
import { nameWords } from '#source/checks/name-words';

const INIT_PATTERN = /^init(?:[A-Z]|$)/u;
const SEPARATOR_PATTERN = /[_-]/u;
const TOKEN_PATTERN = /[A-Za-z][\w-]*/gu;
const outsideNamePatterns = [
  /https?:\/\/\S+/gu,
  /@[a-z][\w-]*\/[\w.-]+/gu,
  /\.(?:cjs|css|html|js|json|jsx|md|mjs|svg|ts|tsx)\b/gu,
  /<\/?(?:img|nav)\b/gu,
  /(["'`])(?:img|init|nav)\1/gu,
  /\bposthog(?:-js\b|\.init\b)/gu,
  /\bpragma_\w+/gu,
  /\b(?=[A-F]*\d)[\dA-F]{9,64}\b/gu,
  /\b(?=[a-f]*\d)[\da-f]{9,64}\b/gu,
  /\bthis\.ctx\b/gu,
] as const;
const forbiddenWords = new Set<string>([
  'act',
  'bg',
  'btn',
  'cap',
  'cb',
  'cfg',
  'cta',
  'ctx',
  'del',
  'desc',
  'el',
  'err',
  'evt',
  'hl',
  'idx',
  'img',
  'info',
  'init',
  'js',
  'lg',
  'md',
  'msg',
  'nav',
  'num',
  'obj',
  'prev',
  'qty',
  'sm',
  'str',
  'tip',
  'tmp',
  'val',
  'wa',
  'wpp',
]);
const HEX_PIECE_PATTERN = /^(?=.*\d)[0-9a-f]{3,8}$/iu;
const fixedNames = new Set<string>(['allowJs', 'commit-msg', 'img', 'img-src', 'nav']);

export function abbreviationProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (
    !isAbbreviationCheckedFile(filePath) ||
    isCopyFile(filePath) ||
    normalizedPath(filePath).endsWith('source/checks/abbreviation-rules.ts')
  ) {
    return [];
  }
  return Array.from(abbreviatedWords(text), (word) => `${filePath} uses the abbreviation ${word}`);
}

function abbreviatedWords(text: string): ReadonlySet<string> {
  const words = new Set<string>();
  let scanned = text;
  for (const pattern of outsideNamePatterns) {
    scanned = scanned.replaceAll(pattern, ' ');
  }
  for (const [token] of scanned.matchAll(TOKEN_PATTERN)) {
    if (fixedNames.has(token)) {
      continue;
    }
    for (const word of tokenWords(token)) {
      if (!isAbbreviation(word, token)) {
        continue;
      }
      words.add(word);
    }
  }
  return words;
}

function isAbbreviation(word: string, token: string): boolean {
  return forbiddenWords.has(word) && (word !== 'init' || INIT_PATTERN.test(token));
}

function tokenWords(token: string): ReadonlyArray<string> {
  return token
    .split(SEPARATOR_PATTERN)
    .flatMap((piece) => (HEX_PIECE_PATTERN.test(piece) ? [] : nameWords(piece)));
}

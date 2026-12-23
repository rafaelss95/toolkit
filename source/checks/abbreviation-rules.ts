import { isAbbreviationCheckedFile, isCopyFile, normalizedPath } from '#source/checks/file-kinds';

const INIT_PATTERN = /^init(?:[A-Z]|$)/u;
const SEPARATOR_PATTERN = /[_-]/u;
const TOKEN_PATTERN = /[A-Za-z][\w-]*/gu;
const addressPatterns = [
  /https?:\/\/\S+/gu,
  /\.(?:cjs|css|html|js|json|jsx|md|mjs|svg|ts|tsx)\b/gu,
  /<\/?(?:img|nav)\b/gu,
  /(["'`])(?:img|init|nav)\1/gu,
  /\bposthog(?:-js\b|\.init\b)/gu,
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
const WORD_PATTERN = /[A-Z]+(?=[A-Z][a-z])|[A-Z]?[a-z]+|[A-Z]+/gu;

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
  for (const pattern of addressPatterns) {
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
  const words: string[] = [];
  for (const piece of token.split(SEPARATOR_PATTERN)) {
    if (HEX_PIECE_PATTERN.test(piece)) {
      continue;
    }
    for (const [word] of piece.matchAll(WORD_PATTERN)) {
      words.push(word.toLowerCase());
    }
  }
  return words;
}

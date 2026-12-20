import {
  isCopyFile,
  isLanguageCheckedFile,
  isMarkdownFile,
  normalizedPath,
} from '#source/checks/file-kinds';
import { configuration } from '#source/configuration';

const COMMENT_MARK_LENGTH = 2;
const ESCAPED_PAIR_LENGTH = 2;
const ACCENT_PATTERN = /[áàâãéêíóôõúç]/iu;
const britishSpellings = new Set<string>([
  'analyse',
  'apologise',
  'authorise',
  'behaviour',
  'behaviours',
  'cancelled',
  'cancelling',
  'catalogue',
  'catalogues',
  'centre',
  'centres',
  'colour',
  'colours',
  'customise',
  'emphasise',
  'favourite',
  'favourites',
  'finalise',
  'grey',
  'greys',
  'jewellery',
  'labelled',
  'licence',
  'licences',
  'maximise',
  'minimise',
  'organise',
  'organised',
  'organising',
  'realise',
  'realised',
  'recognise',
  'specialise',
  'summarise',
  'travelling',
]);
const portugueseWords = new Set<string>([
  'aniversario',
  'arvore',
  'baixar',
  'botao',
  'celular',
  'comentario',
  'computador',
  'desfazer',
  'duvida',
  'enfeite',
  'escreva',
  'estrela',
  'icone',
  'limpar',
  'miniatura',
  'pagina',
  'politica',
  'posicao',
  'presente',
  'previa',
  'quadro',
  'revisao',
  'rodape',
  'titulo',
]);
const REGULAR_EXPRESSION_PRECEDING_CHARACTERS = '([{,:;=?&|~!+-*%^';

export function languageProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isLanguageCheckedFile(filePath) || isExempt(filePath)) {
    return [];
  }
  const scanned = isMarkdownFile(filePath) ? markdownProse(text) : codeRegions(text);
  const problems: string[] = [];
  const portugueseWord = listedWord(scanned, portugueseWords);
  if (ACCENT_PATTERN.test(scanned)) {
    problems.push(`${filePath} uses Portuguese outside ${configuration().copyFile}`);
  } else if (portugueseWord != null) {
    problems.push(`${filePath} uses the Portuguese word ${portugueseWord}`);
  }
  const britishSpelling = listedWord(scanned, britishSpellings);
  if (britishSpelling != null) {
    problems.push(`${filePath} uses the British spelling ${britishSpelling}`);
  }
  return problems;
}

function canStartRegularExpression(result: string): boolean {
  const trimmed = result.trimEnd();
  const previous = trimmed.at(-1) ?? '';
  return (
    previous.length === 0 ||
    REGULAR_EXPRESSION_PRECEDING_CHARACTERS.includes(previous) ||
    trimmed.endsWith('return') ||
    trimmed.endsWith('case')
  );
}

function codeRegions(text: string): string {
  return [codeWithoutStrings(text), testTitles(text)].flat().join('\n');
}

function codeWithoutStrings(text: string): string {
  let result = '';
  const stack: string[] = [];
  for (let index = 0; index < text.length; index += 1) {
    const character = text.charAt(index);
    const quote = stack.at(-1) ?? '';
    const step =
      quote.length === 0 ? codeStep(text, index, result) : quotedStep(text, index, quote);
    result += step.output;
    index = step.index;
    if (step.isClosing) {
      stack.pop();
    }
    if (step.opening.length > 0) {
      stack.push(step.opening);
    }
    if (step.isPassthrough) {
      result += character;
    }
  }
  return result;
}

function codeStep(text: string, index: number, result: string): ScanStep {
  const character = text.charAt(index);
  const commentEnd = commentEndAt(text, index);
  if (commentEnd != null) {
    return scanStep({ index: commentEnd - 1, output: text.slice(index, commentEnd) });
  }
  if (character === '/' && canStartRegularExpression(result)) {
    return scanStep({ index: regularExpressionEnd(text, index), output: ' ' });
  }
  if (character === '"' || character === "'" || character === '`') {
    return scanStep({ index, opening: character, output: ' ' });
  }
  return scanStep({ index, isPassthrough: true });
}

function commentEndAt(text: string, index: number): number | null {
  switch (text.slice(index, index + COMMENT_MARK_LENGTH)) {
    case '/*': {
      const end = text.indexOf('*/', index + COMMENT_MARK_LENGTH);
      return end === -1 ? text.length : end + COMMENT_MARK_LENGTH;
    }
    case '//': {
      const end = text.indexOf('\n', index);
      return end === -1 ? text.length : end;
    }
  }
  return null;
}

function isExempt(filePath: string): boolean {
  const path = normalizedPath(filePath);
  return isCopyFile(path) || path.endsWith('source/checks/language-rules.ts');
}

function listedWord(text: string, words: ReadonlySet<string>): string | null {
  for (const [token] of text.toLowerCase().matchAll(/[a-zà-ÿ]+/gu)) {
    const plain = token.normalize('NFD').replaceAll(/\p{M}/gu, '');
    if (words.has(plain)) {
      return token;
    }
  }
  return null;
}

function markdownProse(text: string): string {
  return text
    .replaceAll(/```[\s\S]*?```/gu, ' ')
    .replaceAll(/`[^`]*`/gu, ' ')
    .replaceAll(/https?:\/\/\S+/gu, ' ')
    .replaceAll(/\/[a-z0-9][a-z0-9-]*/gu, ' ');
}

function quotedStep(text: string, index: number, quote: string): ScanStep {
  const character = text.charAt(index);
  if (quote === '{') {
    return templateExpressionStep(character, index);
  }
  if (quote === '`' && character === '$' && text.charAt(index + 1) === '{') {
    return scanStep({ index: index + 1, opening: '{', output: '  ' });
  }
  if (character === '\\') {
    return scanStep({ index: index + 1, output: '  ' });
  }
  return scanStep({ index, isClosing: character === quote, output: ' ' });
}

function regularExpressionEnd(text: string, start: number): number {
  let index = start + 1;
  let isCharacterClass = false;
  while (index < text.length) {
    const character = text.charAt(index);
    if (character === '\\') {
      index += ESCAPED_PAIR_LENGTH;
      continue;
    }
    if (character === '\n' || (character === '/' && !isCharacterClass)) {
      return index;
    }
    if (character === '[' || character === ']') {
      isCharacterClass = character === '[';
    }
    index += 1;
  }
  return text.length - 1;
}

function scanStep(partial: ScanStepInput): ScanStep {
  return { isClosing: false, isPassthrough: false, opening: '', output: '', ...partial };
}

function templateExpressionStep(character: string, index: number): ScanStep {
  switch (character) {
    case '"':
    case "'":
    case '`':
      return scanStep({ index, opening: character, output: ' ' });
    case '{':
      return scanStep({ index, isPassthrough: true, opening: '{' });
    case '}':
      return scanStep({ index, isClosing: true, output: ' ' });
  }
  return scanStep({ index, isPassthrough: true });
}

function testTitles(text: string): ReadonlyArray<string> {
  const titles: string[] = [];
  for (const [, singleQuoted, doubleQuoted, backticked] of text.matchAll(
    /(?:describe|test(?:\.describe)?)\(\s*(?:'([^']*)'|"([^"]*)"|`([^`]*)`)/gu,
  )) {
    titles.push(singleQuoted ?? doubleQuoted ?? backticked ?? '');
  }
  return titles;
}

type ScanStep = {
  index: number;
  isClosing: boolean;
  isPassthrough: boolean;
  opening: string;
  output: string;
};

type ScanStepInput = Partial<ScanStep> & Pick<ScanStep, 'index'>;

import {
  isCopyFile,
  isLanguageCheckedFile,
  isMarkdownFile,
  normalizedPath,
} from '#source/checks/file-kinds';
import { configuration } from '#source/configuration';

const ACCENT_MARK_PATTERN = /\p{M}/gu;
const ADDRESS_PATTERN = /https?:\/\/\S+/gu;
const CODE_BLOCK_PATTERN = /```[\s\S]*?```/gu;
const INLINE_CODE_PATTERN = /`[^`]*`/gu;
const PATH_PART_PATTERN = /\/[a-z0-9][a-z0-9-]*/gu;
const TEST_TITLE_PATTERN =
  /(?:describe|test(?:\.describe)?)\(\s*(?:'([^']*)'|"([^"]*)"|`([^`]*)`)/gu;
const WORD_PATTERN = /[a-zà-ÿ]+/gu;
const COMMENT_MARK_LENGTH = 2;
const ESCAPED_PAIR_LENGTH = 2;
const ACCENT_PATTERN = /[áàâãéêíóôõúç]/iu;
const GLOSSARY_PATH = 'docs/glossary.md';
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
  'aporte',
  'aportes',
  'arrematacao',
  'arrematante',
  'arremate',
  'arvore',
  'avaliacao',
  'baixar',
  'botao',
  'caucao',
  'celular',
  'comentario',
  'comissao',
  'computador',
  'condominio',
  'corretagem',
  'cota',
  'cotas',
  'desconto',
  'desfazer',
  'desocupacao',
  'duvida',
  'editais',
  'edital',
  'enfeite',
  'escreva',
  'escritura',
  'estrela',
  'funil',
  'icone',
  'imoveis',
  'imovel',
  'lance',
  'lances',
  'leilao',
  'leiloeiro',
  'limpar',
  'lote',
  'lotes',
  'matricula',
  'miniatura',
  'modalidade',
  'pagina',
  'parcela',
  'politica',
  'posicao',
  'prazo',
  'presente',
  'previa',
  'quadro',
  'reforma',
  'revisao',
  'rodape',
  'titulo',
  'triagem',
  'venda',
  'vistoria',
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
  return (
    isCopyFile(path) ||
    path.endsWith('source/checks/language-rules.ts') ||
    path.endsWith(GLOSSARY_PATH)
  );
}

function listedWord(text: string, words: ReadonlySet<string>): string | null {
  for (const [token] of text.toLowerCase().matchAll(WORD_PATTERN)) {
    const plain = token.normalize('NFD').replaceAll(ACCENT_MARK_PATTERN, '');
    if (words.has(plain)) {
      return token;
    }
  }
  return null;
}

function markdownProse(text: string): string {
  return text
    .replaceAll(CODE_BLOCK_PATTERN, ' ')
    .replaceAll(INLINE_CODE_PATTERN, ' ')
    .replaceAll(ADDRESS_PATTERN, ' ')
    .replaceAll(PATH_PART_PATTERN, ' ');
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
  for (const [, singleQuoted, doubleQuoted, backticked] of text.matchAll(TEST_TITLE_PATTERN)) {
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

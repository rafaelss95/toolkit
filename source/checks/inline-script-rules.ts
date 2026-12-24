import typescript from 'typescript';
import { descendants, parsedSource } from '#source/checks/syntax-tree';

const codeTypes = new Set<string>(['', 'module', 'text/javascript']);
const SCRIPT_PATTERN = /<script\b(?<attributes>[^>]*)>(?<code>.*?)<\/script>/gisu;
const SOURCE_ATTRIBUTE_PATTERN = /\bsrc\s*=/iu;
const START_LENGTH_IN_CHARACTERS = 40;
const TYPE_ATTRIBUTE_PATTERN = /\btype\s*=\s*["']?(?<type>[^"'\s>]*)/iu;

export function inlineScriptProblems(filePath: string, markup: string): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const { groups } of markup.matchAll(SCRIPT_PATTERN)) {
    const { attributes = '', code = '' } = groups ?? {};
    if (!isInlineCode(attributes) || !codeWithoutTemplates(code.trim()).includes('\n')) {
      continue;
    }
    const [firstLine = ''] = code.trim().split('\n');
    problems.push(
      `${filePath} has an inline script that the build did not compact, "${firstLine.slice(0, START_LENGTH_IN_CHARACTERS)}"`,
    );
  }
  return problems;
}

function isInlineCode(attributes: string): boolean {
  const type = TYPE_ATTRIBUTE_PATTERN.exec(attributes)?.groups?.type ?? '';
  return !SOURCE_ATTRIBUTE_PATTERN.test(attributes) && codeTypes.has(type.toLowerCase());
}

function codeWithoutTemplates(code: string): string {
  const parts: string[] = [];
  let startIndex = 0;
  for (const node of descendants(parsedSource('inline.js', code))) {
    if (!typescript.isTemplateLiteralToken(node)) {
      continue;
    }
    parts.push(code.slice(startIndex, node.getStart()));
    startIndex = node.getEnd();
  }
  return [...parts, code.slice(startIndex)].join('');
}

import typescript from 'typescript';
import { measureWords } from '#source/checks/measure-words';
import { descendants } from '#source/checks/syntax-tree';

const SINGULAR_ENDING_PATTERN = /(?:is|ss|us)$/u;
const MEASURE_PATTERN = /In(?:[A-Z][a-z]+){1,2}$/u;
const LAST_WORD_PATTERN = /(?:^|[a-z\d_])(?<word>[A-Z]?[a-z]+|[A-Z]+)\d*$/u;

export function pluralProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const node of descendants(source)) {
    const listedNumber = numberNamedAsList(node);
    if (listedNumber != null) {
      problems.push(
        `${source.fileName} names the number ${listedNumber} as a list, end it in Count`,
      );
    }
  }
  return problems;
}

function lastWord(name: string): string {
  return (LAST_WORD_PATTERN.exec(name)?.groups?.word ?? name).toLowerCase();
}

function numberNamedAsList(node: typescript.Node): string | null {
  const name = numberName(node);
  if (name == null || MEASURE_PATTERN.test(name)) {
    return null;
  }
  const word = lastWord(name);
  const isList =
    word.endsWith('s') && !SINGULAR_ENDING_PATTERN.test(word) && !measureWords.has(word);
  return isList ? name : null;
}

function numberName(node: typescript.Node): string | null {
  const isTyped =
    typescript.isParameter(node) ||
    typescript.isPropertySignature(node) ||
    typescript.isVariableDeclaration(node);
  if (!isTyped || node.type?.kind !== typescript.SyntaxKind.NumberKeyword) {
    return null;
  }
  return typescript.isIdentifier(node.name) ? node.name.text : null;
}

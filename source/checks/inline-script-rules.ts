import typescript from 'typescript';

const codeTypes = new Set<string>(['', 'module', 'text/javascript']);
const scriptPattern = /<script\b(?<attributes>[^>]*)>(?<code>.*?)<\/script>/gisu;
const sourceAttributePattern = /\bsrc\s*=/iu;
const START_LENGTH_IN_CHARACTERS = 40;
const typeAttributePattern = /\btype\s*=\s*["']?(?<type>[^"'\s>]*)/iu;

export function inlineScriptProblems(filePath: string, markup: string): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const { groups } of markup.matchAll(scriptPattern)) {
    const { attributes = '', code = '' } = groups ?? {};
    const type = typeAttributePattern.exec(attributes)?.groups?.type ?? '';
    if (
      sourceAttributePattern.test(attributes) ||
      !codeTypes.has(type.toLowerCase()) ||
      !codeWithoutTemplates(code.trim()).includes('\n')
    ) {
      continue;
    }
    const [firstLine = ''] = code.trim().split('\n');
    problems.push(
      `${filePath} has an inline script that the build did not compact, "${firstLine.slice(0, START_LENGTH_IN_CHARACTERS)}"`,
    );
  }
  return problems;
}

function codeWithoutTemplates(code: string): string {
  const source = typescript.createSourceFile(
    'inline.js',
    code,
    typescript.ScriptTarget.Latest,
    true,
  );
  const parts: string[] = [];
  let startIndex = 0;
  const visit = (node: typescript.Node): void => {
    if (typescript.isTemplateLiteralToken(node)) {
      parts.push(code.slice(startIndex, node.getStart(source)));
      startIndex = node.getEnd();
      return;
    }
    typescript.forEachChild(node, visit);
  };
  visit(source);
  return [...parts, code.slice(startIndex)].join('');
}

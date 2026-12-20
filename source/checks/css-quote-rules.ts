import { parse } from 'postcss';
import { startLineNumber } from '#source/checks/css-tree';

const CHARSET_RULE_NAME = 'charset';
const STRING_PATTERN = /'(?:[^'\\]|\\.)*'|"(?<text>(?:[^"\\]|\\.)*)"/gu;

export function cssQuoteProblems(filePath: string, style: string): ReadonlyArray<string> {
  const problems: string[] = [];
  parse(style).walk((node) => {
    let text = '';
    if (node.type === 'atrule' && node.name !== CHARSET_RULE_NAME) {
      ({ params: text } = node);
    } else if (node.type === 'decl') {
      ({ value: text } = node);
    } else if (node.type === 'rule') {
      ({ selector: text } = node);
    }
    for (const { 0: quoted, groups } of text.matchAll(STRING_PATTERN)) {
      if (groups?.text == null || groups.text.includes("'")) {
        continue;
      }
      problems.push(
        `${filePath}:${String(startLineNumber(node))} writes ${quoted} with double quotes, use single quotes as the code does`,
      );
    }
  });
  return problems;
}

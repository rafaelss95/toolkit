import typescript from 'typescript';
import { isScriptFile, isTestFile } from '#source/checks/file-kinds';
import { measuredExpectations } from '#source/checks/measured-durations';
import { descendants, parsedSource } from '#source/checks/syntax-tree';

const flakyHabits = [
  { pattern: /\bMath\.random\s*\(/u, problem: 'depends on chance' },
  {
    pattern: /\bnetworkidle\b/u,
    problem: 'waits for the network to go quiet instead of a condition',
  },
  { pattern: /\.only\s*\(/u, problem: 'focuses a test and skips the rest' },
  { pattern: /\bpage\.pause\s*\(/u, problem: 'stops for a debugger' },
  { pattern: /\bretries\s*:/u, problem: 'retries a test instead of fixing it' },
  { pattern: /\bsetTimeout\s*\(/u, problem: 'waits on a timer instead of a condition' },
  { pattern: /\bwaitForTimeout\s*\(/u, problem: 'waits for a fixed time instead of a condition' },
] as const;
const HELPER_CALL_PATTERN = /\bawait (?!expect\b)\w+\(/u;
const PAGE_OPENING_PATTERN =
  /\.(?:click|dblclick|evaluate|goBack|goForward|goto|newPage|press|reload|setContent|tap|waitForEvent|waitForURL)\(/u;
const START_SCRIPT_PATTERN = /^await (?<page>\w+)(?:\.context\(\))?\.addInitScript\(/u;
const TEST_CALL_PATTERN = /^test(?:\.\w+)*$/u;

export function flakyTestProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isTestFile(filePath)) {
    return [];
  }
  const problems: string[] = [];
  for (const { pattern, problem } of flakyHabits) {
    if (!pattern.test(text)) {
      continue;
    }
    problems.push(`${filePath} ${problem}`);
  }
  return isScriptFile(filePath) ? [problems, scriptProblems(filePath, text)].flat() : problems;
}

function lateStartScripts(source: typescript.SourceFile): ReadonlyArray<typescript.Statement> {
  return descendants(source).flatMap((node) => {
    const body = testBody(node);
    return body == null
      ? []
      : body.statements.filter((statement) => isLateStartScript(body.statements, statement));
  });
}

function isLateStartScript(
  statements: ReadonlyArray<typescript.Statement>,
  statement: typescript.Statement,
): boolean {
  const { page } = START_SCRIPT_PATTERN.exec(statement.getText())?.groups ?? {};
  if (page == null) {
    return false;
  }
  const texts = statements.map((other) => other.getText());
  const index = statements.indexOf(statement);
  return (
    texts.slice(0, index).some((text) => text.includes(`${page}.goto(`)) &&
    !texts
      .slice(index + 1)
      .some((text) => PAGE_OPENING_PATTERN.test(text) || HELPER_CALL_PATTERN.test(text))
  );
}

function scriptProblems(filePath: string, text: string): ReadonlyArray<string> {
  const source = parsedSource(filePath, text);
  const place = (node: typescript.Node): string =>
    `${filePath}:${String(source.getLineAndCharacterOfPosition(node.getStart()).line + 1)}`;
  return [
    lateStartScripts(source).map(
      (node) =>
        `${place(node)} calls addInitScript on a page that is already open, where the script never runs, call it before goto`,
    ),
    measuredExpectations(source).map(
      (node) =>
        `${place(node)} expects a duration, which changes with the machine, prove what happened instead`,
    ),
  ].flat();
}

function testBody(node: typescript.Node): typescript.Block | null {
  if (!typescript.isCallExpression(node) || !TEST_CALL_PATTERN.test(node.expression.getText())) {
    return null;
  }
  const body = node.arguments.find((argument) => typescript.isArrowFunction(argument))?.body;
  return body != null && typescript.isBlock(body) ? body : null;
}

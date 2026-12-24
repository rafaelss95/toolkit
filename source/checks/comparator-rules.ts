import typescript from 'typescript';
import type { FunctionValue } from '#source/checks/syntax-tree';
import { descendants, isFunctionValue, isNamedVariable } from '#source/checks/syntax-tree';

const COMPARATOR_NAME_PATTERN = /^compare(?:[A-Z]|$)/u;
const COMPARATOR_PARAMETERS = 'one and other';
const PARAMETER_COUNT = 2;
const sortMethodNames = new Set<string>(['sort', 'toSorted']);

export function comparatorProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  const nodes = descendants(source);
  const sorterNames = new Set(
    nodes.flatMap((node) => (typescript.isIdentifier(node) && isSorter(node) ? [node.text] : [])),
  );
  const problems: string[] = [];
  for (const node of nodes) {
    if (!typescript.isFunctionDeclaration(node) && !isFunctionValue(node)) {
      continue;
    }
    const name = functionName(node);
    const names = node.parameters.map((parameter) => parameter.name.getText()).join(' and ');
    const isComparator = isSorter(node) || sorterNames.has(name) || comparesByName(node, name);
    if (
      !isComparator ||
      node.parameters.length !== PARAMETER_COUNT ||
      names === COMPARATOR_PARAMETERS
    ) {
      continue;
    }
    problems.push(
      `${source.fileName} names the parameters of ${name} ${names} instead of ${COMPARATOR_PARAMETERS}`,
    );
  }
  return problems;
}

function comparesByName(node: ComparableFunction, name: string): boolean {
  const types = new Set(node.parameters.map(({ type }) => type?.getText() ?? ''));
  return types.size === 1 && COMPARATOR_NAME_PATTERN.test(name);
}

function functionName(node: ComparableFunction): string {
  const named = isNamedVariable(node.parent) ? node.parent : node;
  return named.name?.text ?? 'the comparator';
}

function isSorter(node: typescript.Node): boolean {
  const { parent } = node;
  return (
    typescript.isCallExpression(parent) &&
    parent.arguments.at(0) === node &&
    typescript.isPropertyAccessExpression(parent.expression) &&
    sortMethodNames.has(parent.expression.name.text)
  );
}

type ComparableFunction = FunctionValue | typescript.FunctionDeclaration;

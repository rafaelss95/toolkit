import typescript from 'typescript';
import { descendants } from '#source/checks/syntax-tree';

const COMPARATOR_NAME_PATTERN = /^compare(?:[A-Z]|$)/u;
const COMPARATOR_PARAMETERS = 'one and other';
const PARAMETER_COUNT = 2;
const sortMethodNames = new Set<string>(['sort', 'toSorted']);

export function comparatorProblems(
  filePath: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const nodes = descendants(source);
  const sorterNames = new Set(nodes.flatMap((node) => sorterName(node) ?? []));
  const problems: string[] = [];
  for (const node of nodes) {
    const declared = declaredFunction(node);
    if (declared == null || !isComparatorShape(declared, sorterNames)) {
      continue;
    }
    const names = declared.parameterNames.join(' and ');
    if (names === COMPARATOR_PARAMETERS) {
      continue;
    }
    problems.push(
      `${filePath} names the parameters of ${declared.name} ${names} instead of ${COMPARATOR_PARAMETERS}`,
    );
  }
  return problems;
}

function declaredFunction(node: typescript.Node): DeclaredFunction | null {
  if (typescript.isFunctionDeclaration(node) && node.name != null) {
    return { ...parametersOf(node), name: node.name.text };
  }
  if (!typescript.isVariableDeclaration(node) || !typescript.isIdentifier(node.name)) {
    return null;
  }
  const { initializer } = node;
  const isFunction =
    initializer != null &&
    (typescript.isArrowFunction(initializer) || typescript.isFunctionExpression(initializer));
  return isFunction ? { ...parametersOf(initializer), name: node.name.text } : null;
}

function isComparatorShape(
  { hasSameTypes, name, parameterNames }: DeclaredFunction,
  sorterNames: ReadonlySet<string>,
): boolean {
  return (
    parameterNames.length === PARAMETER_COUNT &&
    (sorterNames.has(name) || (hasSameTypes && COMPARATOR_NAME_PATTERN.test(name)))
  );
}

function parametersOf({
  parameters,
}: typescript.SignatureDeclaration): Omit<DeclaredFunction, 'name'> {
  return {
    hasSameTypes: new Set(parameters.map(({ type }) => type?.getText() ?? '')).size === 1,
    parameterNames: parameters.map(({ name }) => name.getText()),
  };
}

function sorterName(node: typescript.Node): string | null {
  if (
    !typescript.isCallExpression(node) ||
    !typescript.isPropertyAccessExpression(node.expression) ||
    !sortMethodNames.has(node.expression.name.text)
  ) {
    return null;
  }
  const [sorter] = node.arguments;
  return sorter != null && typescript.isIdentifier(sorter) ? sorter.text : null;
}

type DeclaredFunction = {
  hasSameTypes: boolean;
  name: string;
  parameterNames: ReadonlyArray<string>;
};

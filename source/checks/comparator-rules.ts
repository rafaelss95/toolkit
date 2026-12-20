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
    if (
      declared == null ||
      declared.parameterNames.length !== PARAMETER_COUNT ||
      (!sorterNames.has(declared.name) &&
        (!declared.hasSameTypes || !COMPARATOR_NAME_PATTERN.test(declared.name)))
    ) {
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
  if (
    typescript.isVariableDeclaration(node) &&
    typescript.isIdentifier(node.name) &&
    node.initializer != null &&
    (typescript.isArrowFunction(node.initializer) ||
      typescript.isFunctionExpression(node.initializer))
  ) {
    return { ...parametersOf(node.initializer), name: node.name.text };
  }
  return null;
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

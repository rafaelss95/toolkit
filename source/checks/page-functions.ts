import typescript from 'typescript';

const pageMethodNames = new Set([
  '$$eval',
  '$eval',
  'addInitScript',
  'evaluate',
  'evaluateAll',
  'evaluateHandle',
  'waitForFunction',
]);

export function outerFunctions(node: typescript.Node): ReadonlyArray<typescript.Node> {
  const functions: typescript.Node[] = [];
  let { parent } = node;
  while (!typescript.isSourceFile(parent)) {
    if (typescript.isFunctionLike(parent)) {
      functions.push(parent);
    }
    ({ parent } = parent);
  }
  return functions;
}

export function sentToPage(node: typescript.Node): typescript.Expression | null {
  if (!typescript.isCallExpression(node)) {
    return null;
  }
  const { expression } = node;
  const [first = null, second = null] = node.arguments;
  if (typescript.isIdentifier(expression)) {
    return expression.text === 'String' ? first : null;
  }
  if (!typescript.isPropertyAccessExpression(expression)) {
    return null;
  }
  const { text: methodName } = expression.name;
  if (methodName === 'toString') {
    return expression.expression;
  }
  if (!pageMethodNames.has(methodName)) {
    return null;
  }
  return methodName.startsWith('$') ? second : first;
}

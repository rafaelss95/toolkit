import typescript from 'typescript';

const TEXT_PROPERTY_NAME = 'text';

export function usedCopyText(
  copyText: string,
  consumerText: string,
  objectNames: ReadonlyArray<string>,
): string {
  const source = typescript.createSourceFile(
    'copy.ts',
    copyText,
    typescript.ScriptTarget.Latest,
    true,
  );
  const parts: string[] = [];
  for (const statement of source.statements) {
    if (typescript.isFunctionDeclaration(statement) && statement.name != null) {
      if (isUsedName(consumerText, statement.name.text)) {
        parts.push(statement.getText(source));
      }
      continue;
    }
    const copyObject = copyObjectOf(statement, objectNames);
    if (copyObject == null) {
      parts.push(statement.getText(source));
      continue;
    }
    for (const property of copyObject.literal.properties) {
      parts.push(...usedPropertyTexts(copyObject.name, property, consumerText, source));
    }
  }
  return parts.join('\n');
}

function copyObjectOf(
  statement: typescript.Statement,
  objectNames: ReadonlyArray<string>,
): CopyObject | null {
  if (!typescript.isVariableStatement(statement)) {
    return null;
  }
  const [declaration] = statement.declarationList.declarations;
  if (
    declaration == null ||
    !typescript.isIdentifier(declaration.name) ||
    !objectNames.includes(declaration.name.text)
  ) {
    return null;
  }
  const literal = objectLiteralOf(declaration.initializer);
  return literal == null ? null : { literal, name: declaration.name.text };
}

function isUsedKey(consumerText: string, objectName: string, key: string): boolean {
  return (
    new RegExp(`\\b${objectName}\\.${TEXT_PROPERTY_NAME}\\.${key}\\b`, 'u').test(consumerText) ||
    consumerText.includes(`'${key}'`) ||
    consumerText.includes(`"${key}"`)
  );
}

function isUsedName(consumerText: string, name: string): boolean {
  return new RegExp(`\\b${name}\\b`, 'u').test(consumerText);
}

function objectLiteralOf(
  expression: typescript.Expression | undefined,
): typescript.ObjectLiteralExpression | null {
  let current = expression;
  while (
    current != null &&
    (typescript.isAsExpression(current) || typescript.isSatisfiesExpression(current))
  ) {
    ({ expression: current } = current);
  }
  return current != null && typescript.isObjectLiteralExpression(current) ? current : null;
}

function usedPropertyTexts(
  objectName: string,
  property: typescript.ObjectLiteralElementLike,
  consumerText: string,
  source: typescript.SourceFile,
): ReadonlyArray<string> {
  const isTextObject =
    typescript.isPropertyAssignment(property) &&
    typescript.isIdentifier(property.name) &&
    property.name.text === TEXT_PROPERTY_NAME;
  const literal = isTextObject ? objectLiteralOf(property.initializer) : null;
  if (literal == null) {
    return [`${objectName}.${property.getText(source)}`];
  }
  const texts: string[] = [];
  for (const entry of literal.properties) {
    if (
      entry.name == null ||
      !typescript.isIdentifier(entry.name) ||
      !isUsedKey(consumerText, objectName, entry.name.text)
    ) {
      continue;
    }
    texts.push(`${objectName}.${TEXT_PROPERTY_NAME}.${entry.getText(source)}`);
  }
  return texts;
}

type CopyObject = { literal: typescript.ObjectLiteralExpression; name: string };

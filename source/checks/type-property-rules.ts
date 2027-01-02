import typescript from 'typescript';
import { descendants, placeOf } from '#source/checks/syntax-tree';

export function typePropertyProblems(source: typescript.SourceFile): ReadonlyArray<string> {
  return descendants(source).flatMap((node) => {
    if (typescript.isPropertySignature(node) && isReadonly(node)) {
      return [`${placeOf(node)} marks ${node.name.getText()} as readonly, leave the word out`];
    }
    return isReadonlyObject(node)
      ? [`${placeOf(node)} wraps an object type in Readonly, write the object type alone`]
      : [];
  });
}

function isReadonly({ modifiers = [] }: PropertyModifiers): boolean {
  return modifiers.some(({ kind }) => kind === typescript.SyntaxKind.ReadonlyKeyword);
}

function isReadonlyObject(node: typescript.Node): boolean {
  return (
    typescript.isTypeReferenceNode(node) &&
    node.typeName.getText() === 'Readonly' &&
    (node.typeArguments ?? []).some((argument) => typescript.isTypeLiteralNode(argument))
  );
}

type PropertyModifiers = { modifiers?: ReadonlyArray<typescript.Modifier> };

import typescript from 'typescript';

export function holdsText(checker: typescript.TypeChecker, type: typescript.Type): boolean {
  const knownType = checker.getBaseConstraintOfType(type) ?? type;
  return knownType.isUnionOrIntersection()
    ? knownType.types.some((part) => holdsText(checker, part))
    : (knownType.flags & typescript.TypeFlags.StringLike) !== 0;
}

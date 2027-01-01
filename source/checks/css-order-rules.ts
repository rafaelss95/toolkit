import type { Declaration, Root } from 'postcss';
import { parse } from 'postcss';
import { propertiesConflict } from '#source/checks/css-longhands';
import { naturalOrder } from '#source/checks/natural-order';

const BROWSER_HACK_PATTERN = /[*_]$/u;
const PROPERTY_NAME_PATTERN = /^(?:--.+|[a-z-]+)$/u;

export function declarationRuns(root: Root): ReadonlyArray<ReadonlyArray<Declaration>> {
  const openRuns = new Map<unknown, Declaration[]>();
  const runs: Declaration[][] = [];
  root.walk((node) => {
    const { parent } = node;
    if (node.type === 'comment') {
      return;
    }
    if (node.type !== 'decl' || !isSortable(node)) {
      openRuns.delete(parent);
      return;
    }
    const openDeclarations = openRuns.get(parent);
    if (openDeclarations != null) {
      openDeclarations.push(node);
      return;
    }
    const newDeclarations = [node];
    openRuns.set(parent, newDeclarations);
    runs.push(newDeclarations);
  });
  return runs;
}

export function propertyOrderProblems(filePath: string, style: string): ReadonlyArray<string> {
  return declarationRuns(parse(style)).every(
    (declarations) => sortedDeclarations(declarations) === declarations,
  )
    ? []
    : [`${filePath} properties are not in safe alphabetical order`];
}

export function sortedDeclarations(
  declarations: ReadonlyArray<Declaration>,
): ReadonlyArray<Declaration> {
  const customProperties = declarations
    .filter((declaration) => isCustomProperty(declaration))
    .toSorted(nameOrder);
  const sorted: Declaration[] = [];
  let waiting: Declaration[] = [];
  for (const declaration of declarations) {
    const next = isCustomProperty(declaration) ? customProperties.shift() : declaration;
    if (next == null) {
      continue;
    }
    if (waiting.some(({ prop }) => propertiesConflict(prop, next.prop))) {
      sorted.push(...waiting.toSorted(nameOrder));
      waiting = [];
    }
    waiting.push(next);
  }
  sorted.push(...waiting.toSorted(nameOrder));
  return sorted.every((declaration, index) => declaration === declarations[index])
    ? declarations
    : sortedDeclarations(sorted);
}

function isCustomProperty({ prop }: Declaration): boolean {
  return prop.startsWith('--');
}

function isSortable({ prop, raws }: Declaration): boolean {
  return PROPERTY_NAME_PATTERN.test(prop) && !BROWSER_HACK_PATTERN.test(raws.before ?? '');
}

function nameOrder(one: Declaration, other: Declaration): number {
  return naturalOrder(one.prop, other.prop);
}

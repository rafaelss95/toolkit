export function isAstroNode(value: unknown): value is AstroNode {
  return typeof value === 'object' && value != null;
}

export function nodeProperty(value: unknown, property: string): AstroNode | null {
  if (!isAstroNode(value)) {
    return null;
  }
  const result = value[property];
  return isAstroNode(result) ? result : null;
}

export function nodeType(value: unknown): string {
  return stringProperty(value, 'type') ?? '';
}

export function stringProperty(value: unknown, property: string): string | null {
  if (!isAstroNode(value)) {
    return null;
  }
  const result = value[property];
  return typeof result === 'string' ? result : null;
}

export type AstroNode = Record<string, unknown>;

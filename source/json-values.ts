export function jsonRecord(text: string): Readonly<Record<string, unknown>> | null {
  try {
    const value: unknown = JSON.parse(text);
    return isRecord(value) ? value : null;
  } catch {
    return null;
  }
}

export function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value != null && !Array.isArray(value);
}

export function listAt(value: unknown, keys: ReadonlyArray<string>): ReadonlyArray<unknown> {
  const list = valueAt(value, keys);
  return Array.isArray(list) ? list : [];
}

export function numberAt(value: unknown, keys: ReadonlyArray<string>): number | null {
  const number = valueAt(value, keys);
  return typeof number === 'number' ? number : null;
}

export function textAt(value: unknown, keys: ReadonlyArray<string>): string | null {
  const text = valueAt(value, keys);
  return typeof text === 'string' ? text : null;
}

export function valueAt(value: unknown, keys: ReadonlyArray<string>): unknown {
  let current = value;
  for (const key of keys) {
    current = isRecord(current) ? current[key] : null;
  }
  return current;
}

export type JsonRecord = Readonly<Record<string, unknown>>;

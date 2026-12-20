import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { JsonRecord } from '#source/json-values';
import { isRecord } from '#source/json-values';

export function inheritedLayers(
  configurationPath: string,
  configuration: JsonRecord,
): ReadonlyArray<JsonRecord> {
  const layers: JsonRecord[] = [];
  for (const path of extendedPaths(configurationPath, configuration)) {
    const layer = configurationAt(path);
    if (layer == null) {
      continue;
    }
    layers.push(...inheritedLayers(path, layer), layer);
  }
  return layers;
}

export function mergedLists(
  layers: ReadonlyArray<JsonRecord>,
  name: string,
): ReadonlyArray<unknown> | null {
  let merged: ReadonlyArray<unknown> | null = null;
  for (const { [name]: list } of layers) {
    if (!Array.isArray(list)) {
      continue;
    }
    merged = [merged ?? [], list].flat();
  }
  return merged;
}

export function mergedRecords(layers: ReadonlyArray<JsonRecord>, name: string): JsonRecord | null {
  const entries: [string, unknown][] = [];
  let hasRecord = false;
  for (const { [name]: record } of layers) {
    if (!isRecord(record)) {
      continue;
    }
    hasRecord = true;
    entries.push(...Object.entries(record));
  }
  return hasRecord ? Object.fromEntries(entries) : null;
}

export function configurationAt(path: string): JsonRecord | null {
  if (!existsSync(path)) {
    return null;
  }
  try {
    const value: unknown = JSON.parse(readFileSync(path, 'utf8'));
    return isRecord(value) ? value : null;
  } catch {
    return null;
  }
}

function extendedPaths(
  configurationPath: string,
  { extends: paths }: JsonRecord,
): ReadonlyArray<string> {
  const extended: string[] = [];
  for (const path of Array.isArray(paths) ? paths : []) {
    if (typeof path !== 'string') {
      continue;
    }
    extended.push(join(dirname(configurationPath), path));
  }
  return extended;
}

import { existsSync, readFileSync } from 'node:fs';
import { join, normalize, relative, sep } from 'node:path';
import { isRecord } from '#source/json-values';

const WILDCARD_END_PATTERN = /\*$/u;
const HASH_IMPORT_PATTERN = /(?:\bfrom\s+|\bimport\s*\(?\s*)["'](#[^"']+)["']/gu;
const importedPathEndings = ['.ts', '.tsx', ''] as const;

export function importedFiles(
  root: string,
  entryPaths: ReadonlyArray<string>,
): ReadonlyArray<string> {
  const aliases = packageImportAliases(readFileSync(join(root, 'package.json'), 'utf8'));
  const found = new Set<string>();
  const pending = [...entryPaths];
  while (pending.length > 0) {
    const path = pending.pop() ?? '';
    if (found.has(path) || !existsSync(join(root, path))) {
      continue;
    }
    found.add(path);
    for (const specifier of hashImports(readFileSync(join(root, path), 'utf8'))) {
      const resolved = resolvedImport(root, aliases, specifier);
      if (resolved == null) {
        continue;
      }
      pending.push(relative(root, resolved).split(sep).join('/'));
    }
  }
  return [...found].toSorted();
}

export function hashImports(text: string): ReadonlyArray<string> {
  return Array.from(text.matchAll(HASH_IMPORT_PATTERN), ([, specifier = '']) => specifier);
}

export function packageImportAliases(packageText: string): ReadonlyArray<ImportAlias> {
  const manifest: unknown = JSON.parse(packageText);
  const imports = isRecord(manifest) && isRecord(manifest.imports) ? manifest.imports : {};
  const aliases: ImportAlias[] = [];
  for (const [key, target] of Object.entries(imports)) {
    if (typeof target !== 'string') {
      continue;
    }
    aliases.push({ prefix: key.replace(WILDCARD_END_PATTERN, ''), target });
  }
  aliases.sort((one, other) => other.prefix.length - one.prefix.length);
  return aliases;
}

export function resolvedImport(
  root: string,
  aliases: ReadonlyArray<ImportAlias>,
  specifier: string,
): string | null {
  for (const alias of aliases) {
    if (!specifier.startsWith(alias.prefix)) {
      continue;
    }
    const mappedPath = alias.target.replace(
      WILDCARD_END_PATTERN,
      specifier.slice(alias.prefix.length),
    );
    const basePath = normalize(join(root, mappedPath));
    const candidate = importedPathEndings
      .map((ending) => `${basePath}${ending}`)
      .find((path) => existsSync(path));
    if (candidate != null) {
      return candidate;
    }
  }
  return null;
}

export type ImportAlias = { prefix: string; target: string };

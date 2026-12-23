import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import typescript from 'typescript';
import { isRecord } from '#source/json-values';

const aliasPrefix = '#';
const packageFileName = 'package.json';
const typeScriptFileName = 'tsconfig.json';

export function importPathProblems(root: string): ReadonlyArray<string> {
  const packageText = fileText(root, packageFileName);
  const typeScriptText = fileText(root, typeScriptFileName);
  const paths = typeScriptText == null ? null : typeScriptPaths(typeScriptText);
  if (packageText == null || paths == null) {
    return [];
  }
  const problems: string[] = [];
  const aliases = new Set<string>();
  for (const [key, target] of Object.entries(packageImports(packageText))) {
    aliases.add(key);
    if (typeof target !== 'string') {
      continue;
    }
    const expected = JSON.stringify([target]);
    if (JSON.stringify(paths[key]) === expected) {
      continue;
    }
    problems.push(
      `${typeScriptFileName} does not read ${key} from the same place as ${packageFileName}, set its path to ${expected}`,
    );
  }
  for (const key of Object.keys(paths)) {
    if (!key.startsWith(aliasPrefix) || aliases.has(key)) {
      continue;
    }
    problems.push(
      `${typeScriptFileName} has a path ${key} that ${packageFileName} does not import, add it to imports`,
    );
  }
  return problems;
}

function fileText(root: string, name: string): string | null {
  const path = join(root, name);
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
}

function packageImports(text: string): Readonly<Record<string, unknown>> {
  const manifest: unknown = JSON.parse(text);
  return isRecord(manifest) && isRecord(manifest.imports) ? manifest.imports : {};
}

function typeScriptPaths(text: string): Readonly<Record<string, unknown>> | null {
  const parsed: unknown = typescript.parseConfigFileTextToJson(typeScriptFileName, text);
  const settings = isRecord(parsed) ? parsed.config : null;
  const options = isRecord(settings) ? settings.compilerOptions : null;
  return isRecord(options) && isRecord(options.paths) ? options.paths : null;
}

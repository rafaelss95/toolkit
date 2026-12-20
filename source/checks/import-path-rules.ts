import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import typescript from 'typescript';
import { isRecord } from '#source/json-values';

const ALIAS_PREFIX = '#';
const PACKAGE_FILE_NAME = 'package.json';
const TYPE_SCRIPT_FILE_NAME = 'tsconfig.json';

export function importPathProblems(root: string): ReadonlyArray<string> {
  const packageText = fileText(root, PACKAGE_FILE_NAME);
  const typeScriptText = fileText(root, TYPE_SCRIPT_FILE_NAME);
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
      `${TYPE_SCRIPT_FILE_NAME} does not read ${key} from the same place as ${PACKAGE_FILE_NAME}, set its path to ${expected}`,
    );
  }
  for (const key of Object.keys(paths)) {
    if (!key.startsWith(ALIAS_PREFIX) || aliases.has(key)) {
      continue;
    }
    problems.push(
      `${TYPE_SCRIPT_FILE_NAME} has a path ${key} that ${PACKAGE_FILE_NAME} does not import, add it to imports`,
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
  const parsed: unknown = typescript.parseConfigFileTextToJson(TYPE_SCRIPT_FILE_NAME, text);
  const settings = isRecord(parsed) ? parsed.config : null;
  const options = isRecord(settings) ? settings.compilerOptions : null;
  return isRecord(options) && isRecord(options.paths) ? options.paths : null;
}

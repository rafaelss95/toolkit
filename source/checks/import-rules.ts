import { existsSync, readFileSync } from 'node:fs';
import { join, normalize } from 'node:path';
import type { SourceText } from '#source/checks/files';
import { isScriptFile, relativePath } from '#source/checks/file-kinds';
import { hashImports, packageImportAliases, resolvedImport } from '#source/import-graph';

const cycleRootNames = new Set<string>(['scripts', 'source', 'src']);
const RELATIVE_IMPORT_PATTERN =
  /(?:\bfrom\s+|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*|@import\s+(?:url\(\s*)?)["'](\.\.?\/[^"']+)["']/gu;

export function importCycleProblems(
  root: string,
  sourceTexts: ReadonlyArray<SourceText>,
): ReadonlyArray<string> {
  const packagePath = join(root, 'package.json');
  if (!existsSync(packagePath)) {
    return [];
  }
  const aliases = packageImportAliases(readFileSync(packagePath, 'utf8'));
  const edges = new Map<string, ReadonlySet<string>>();
  for (const { filePath, text } of sourceTexts) {
    if (!isCycleModule(root, filePath)) {
      continue;
    }
    const neighbors = new Set<string>();
    for (const specifier of hashImports(text)) {
      const resolved = resolvedImport(root, aliases, specifier);
      if (resolved != null && isCycleModule(root, resolved)) {
        neighbors.add(resolved);
      }
    }
    edges.set(normalize(filePath), neighbors);
  }
  return cycles(edges).map(
    (cycle) =>
      `import cycle: ${cycle.map((modulePath) => relativePath(root, modulePath)).join(' -> ')}`,
  );
}

export function relativeImportProblems(filePath: string, text: string): ReadonlyArray<string> {
  const problems: string[] = [];
  for (const [, specifier = ''] of text.matchAll(RELATIVE_IMPORT_PATTERN)) {
    problems.push(`${filePath} uses a relative import ${specifier}`);
  }
  return problems;
}

function cycles(
  edges: ReadonlyMap<string, ReadonlySet<string>>,
): ReadonlyArray<ReadonlyArray<string>> {
  const visited = new Set<string>();
  const stack: string[] = [];
  const found: string[][] = [];
  const visit = (modulePath: string): void => {
    const stackIndex = stack.indexOf(modulePath);
    if (stackIndex !== -1) {
      found.push([stack.slice(stackIndex), [modulePath]].flat());
      return;
    }
    if (visited.has(modulePath)) {
      return;
    }
    visited.add(modulePath);
    stack.push(modulePath);
    for (const neighbor of edges.get(modulePath) ?? []) {
      visit(neighbor);
    }
    stack.pop();
  };
  for (const modulePath of edges.keys()) {
    visit(modulePath);
  }
  return found;
}

function isCycleModule(root: string, filePath: string): boolean {
  const [rootName = ''] = relativePath(root, filePath).split('/');
  return cycleRootNames.has(rootName) && isScriptFile(filePath);
}

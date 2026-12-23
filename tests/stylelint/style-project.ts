import type { LinterResult } from 'stylelint';
import { readFileSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { lintStyleFiles } from '#source/stylelint/lint';
import { repositoryRoot } from '#tests/repository-root';
import { writeTree } from '#tests/temporary-files';

const RULES_FILE_NAME = '.stylelintrc.json';

export function lintedProject(files: Readonly<Record<string, string>>): Promise<LinterResult> {
  const toolkitRoot = repositoryRoot();
  const rulesText = readFileSync(join(toolkitRoot, RULES_FILE_NAME), 'utf8');
  const root = writeTree({ ...files, [RULES_FILE_NAME]: rulesText });
  symlinkSync(join(toolkitRoot, 'node_modules'), join(root, 'node_modules'));
  return lintStyleFiles(root);
}

export async function projectWarnings(
  files: Readonly<Record<string, string>>,
): Promise<ReadonlyArray<StyleWarning>> {
  const { results } = await lintedProject(files);
  return results.flatMap(({ warnings }) =>
    warnings.map(({ line, rule, text }) => ({ line, rule, text })),
  );
}

export type StyleWarning = { line: number; rule: string; text: string };

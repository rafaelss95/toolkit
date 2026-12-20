import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import { stripMarkupBlankLines } from '#source/checks/astro-format';
import { isAstroFile } from '#source/checks/file-kinds';
import { readSourceTexts } from '#source/checks/files';
import { reportProblems } from '#source/checks/report';

const root = process.cwd();
const isCheckMode = process.argv.includes('--check');
const packageRoot = join(import.meta.dirname, '..', '..');
const formatterOptions =
  (await resolveConfig(join(root, 'page.astro'))) ??
  (await resolveConfig(join(packageRoot, 'page.astro')));
const astroPluginPath = fileURLToPath(import.meta.resolve('prettier-plugin-astro'));
const problems: string[] = [];
for (const { filePath, text } of readSourceTexts(root)) {
  if (!isAstroFile(filePath)) {
    continue;
  }
  const formatted = stripMarkupBlankLines(
    await format(text, {
      ...formatterOptions,
      filepath: join(root, 'page.astro'),
      parser: 'astro',
      plugins: [astroPluginPath],
    }),
  );
  if (formatted === text) {
    continue;
  }
  if (isCheckMode) {
    problems.push(`${filePath} is not formatted`);
    continue;
  }
  writeFileSync(filePath, formatted);
}
process.exitCode = reportProblems(problems);

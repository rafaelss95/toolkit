import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import { stripMarkupBlankLines } from '#source/checks/astro-format';
import { stripBlankLines } from '#source/checks/blank-line-rules';
import { docListProblems, outdatedReadme } from '#source/checks/doc-list-rules';
import { isAstroFile } from '#source/checks/file-kinds';
import { readSourceTexts } from '#source/checks/files';
import { reportProblems } from '#source/checks/report';

const ROOT = process.cwd();
const IS_CHECK_MODE = process.argv.includes('--check');
const PACKAGE_ROOT = join(import.meta.dirname, '..', '..');
const formatterOptions =
  (await resolveConfig(join(ROOT, 'page.astro'))) ??
  (await resolveConfig(join(PACKAGE_ROOT, 'page.astro')));
const ASTRO_PLUGIN_PATH = fileURLToPath(import.meta.resolve('prettier-plugin-astro'));

async function astroText(text: string): Promise<string> {
  return stripMarkupBlankLines(
    await format(text, {
      ...formatterOptions,
      filepath: join(ROOT, 'page.astro'),
      parser: 'astro',
      plugins: [ASTRO_PLUGIN_PATH],
    }),
  );
}

const sourceTexts = readSourceTexts(ROOT);
const problems = [...docListProblems(ROOT, sourceTexts)];
const readme = outdatedReadme(ROOT, sourceTexts);
if (readme != null && IS_CHECK_MODE) {
  problems.push(`${readme.filePath} has an old list of the docs, run toolkit format`);
}
if (readme != null && !IS_CHECK_MODE) {
  writeFileSync(readme.filePath, readme.text);
}
for (const { filePath, text } of sourceTexts) {
  const formatted = stripBlankLines(filePath, isAstroFile(filePath) ? await astroText(text) : text);
  if (formatted === text) {
    continue;
  }
  if (IS_CHECK_MODE) {
    problems.push(`${filePath} is not formatted`);
    continue;
  }
  writeFileSync(filePath, formatted);
}
process.exitCode = reportProblems(problems);

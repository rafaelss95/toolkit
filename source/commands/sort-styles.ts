import { readFileSync, writeFileSync } from 'node:fs';
import { relative } from 'node:path';
import { withStyles } from '#source/checks/astro-sections';
import { isCssFile } from '#source/checks/file-kinds';
import { sortedStyle } from '#source/checks/style-sort';
import { styleFilePaths } from '#source/stylelint/lint';

for (const filePath of styleFilePaths(process.cwd())) {
  const text = readFileSync(filePath, 'utf8');
  const sorted = isCssFile(filePath) ? sortedStyle(text) : withStyles(text, sortedStyle);
  if (sorted === text) {
    continue;
  }
  writeFileSync(filePath, sorted);
  process.stdout.write(`${relative(process.cwd(), filePath)} has its styles in order now\n`);
}

import { readFileSync, writeFileSync } from 'node:fs';
import { withStyles } from '#source/checks/astro-sections';
import { isCssFile } from '#source/checks/file-kinds';
import { sortedStyle } from '#source/checks/style-sort';
import { styleFilePaths } from '#source/stylelint/lint';

for (const filePath of styleFilePaths(process.cwd())) {
  const text = readFileSync(filePath, 'utf8');
  const sorted = isCssFile(filePath) ? sortedStyle(text) : withStyles(text, sortedStyle);
  if (sorted !== text) {
    writeFileSync(filePath, sorted);
  }
}

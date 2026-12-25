import { afterEach, expect, test, vi } from 'vitest';
import { styleFilePaths, styleFolderProblems, styleReportExitCode } from '#source/stylelint/lint';
import { lintedProject } from '#tests/stylelint/style-project';
import { writeTree } from '#tests/temporary-files';

afterEach(() => {
  vi.restoreAllMocks();
});

test('a style with a problem prints its report and fails', async () => {
  const write = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
  const result = await lintedProject({ 'src/styles/card.css': '.card {\n  color: red;\n}\n' });
  expect(styleReportExitCode(result)).toBe(1);
  expect(write).toHaveBeenCalledWith(result.report);
  expect(result.report).toContain('src/styles/card.css');
});

test('a style without a problem and a project without styles pass', async () => {
  vi.spyOn(process.stdout, 'write').mockReturnValue(true);
  const style = '.card {\n  color: var(--text);\n}\n';
  expect(styleReportExitCode(await lintedProject({ 'src/styles/card.css': style }))).toBe(0);
  expect(styleReportExitCode(await lintedProject({ 'README.md': '# Grapes\n' }))).toBe(0);
});

test('a project names the folders of its styles, and an empty choice fails', () => {
  const files = { 'client/card.css': '', 'print/book.css': '' };
  const hint =
    'no style sheet is in the folders of styleFolders, name theirs in toolkit.config.json';
  expect(styleFolderProblems(writeTree(files))).toStrictEqual([hint]);
  const named = writeTree({ ...files, 'toolkit.config.json': '{ "styleFolders": ["client"] }' });
  expect(styleFolderProblems(named)).toStrictEqual([]);
  expect(styleFilePaths(named)).toStrictEqual([`${named}/client/card.css`]);
  expect(styleFolderProblems(writeTree({ 'README.md': '' }))).toStrictEqual([]);
  expect(styleFolderProblems(writeTree({ 'pages/Card.astro': '' }))).toStrictEqual([hint]);
});

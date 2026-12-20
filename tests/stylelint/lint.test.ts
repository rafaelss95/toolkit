import { afterEach, expect, test, vi } from 'vitest';
import { styleReportExitCode } from '#source/stylelint/lint';
import { lintedProject } from '#tests/stylelint/style-project';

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

const TOOLKIT_FORMAT_CHECK_PATTERN = /\btoolkit(?:\.js)? (?:check\b|format --check\b)/u;

export function isFormatterChecked(packageText: string, script: string): boolean {
  return (
    TOOLKIT_FORMAT_CHECK_PATTERN.test(packageText) ||
    (packageText.includes(script) && packageText.includes('--check'))
  );
}

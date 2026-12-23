const toolkitFormatCheckPattern = /\btoolkit(?:\.js)? (?:check\b|format --check\b)/u;

export function isFormatterChecked(packageText: string, script: string): boolean {
  return (
    toolkitFormatCheckPattern.test(packageText) ||
    (packageText.includes(script) && packageText.includes('--check'))
  );
}

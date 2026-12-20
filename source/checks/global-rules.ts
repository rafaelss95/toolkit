const GLOBAL_PATTERN = /:global\(/gu;

export function globalProblems(filePath: string, text: string): ReadonlyArray<string> {
  return Array.from(text.matchAll(GLOBAL_PATTERN), ({ index }) => {
    const lineNumber = text.slice(0, index).split('\n').length;
    return `${filePath}:${String(lineNumber)} uses :global, read an inherited custom property or take a prop instead`;
  });
}

import { withoutAttribution } from '#source/tool-attribution';

const toolBlockPatterns = [
  /<!-- CURSOR_AGENT_PR_BODY_(?:BEGIN|END) -->/gu,
  /<!-- CURSOR_SUMMARY -->.*?<!-- \/CURSOR_SUMMARY -->/gsu,
  /<!-- Macroscope's pull request summary starts here -->.*?<!-- Macroscope's pull request summary ends here -->/gsu,
  /<div><a href="https:\/\/cursor\.com\/.*?<\/div>/gsu,
  /<sub>[^\n]*cursor\.com[^\n]*<\/sub>/gu,
] as const;

export function mergeMessage(description: string): string {
  const text = toolBlockPatterns.reduce(
    (accumulator, pattern) => accumulator.replaceAll(pattern, ''),
    description.replaceAll('\r\n', '\n'),
  );
  return withoutAttribution(text)
    .replaceAll(/\n{3,}/gu, '\n\n')
    .trim();
}

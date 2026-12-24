import { withoutAttribution } from '#source/tool-attribution';

const WIDE_GAP_PATTERN = /\n{3,}/gu;
const toolBlockPatterns = [
  /<!-- CURSOR_AGENT_PR_BODY_(?:BEGIN|END) -->/gu,
  /<!-- claude-projects-attribution: .*? -->/gsu,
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
  return withoutAttribution(text).replaceAll(WIDE_GAP_PATTERN, '\n\n').trim();
}

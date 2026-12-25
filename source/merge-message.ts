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
  let text = description.replaceAll('\r\n', '\n');
  for (const pattern of toolBlockPatterns) {
    text = text.replaceAll(pattern, '');
  }
  return withoutAttribution(text).replaceAll(WIDE_GAP_PATTERN, '\n\n').trim();
}

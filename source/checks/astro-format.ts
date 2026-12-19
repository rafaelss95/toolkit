import { frontmatterSection } from '#source/checks/astro-sections';
import { normalizeCssSpacing } from '#source/checks/css-spacing-rules';

const FRONTMATTER_CLOSING_LENGTH = 4;
const blankLinesPattern = /\n(?:[^\S\n]*\n)+/gu;
const leadingBlankLinesPattern = /^(?:[^\S\n]*\n)+/u;
const protectedBlockPattern =
  /(<pre\b[^>]*>[\s\S]*?<\/pre>|<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<textarea\b[^>]*>[\s\S]*?<\/textarea>)/giu;
const protectedBlockStartPattern = /^<(?:pre|script|textarea)\b/iu;

export function stripMarkupBlankLines(text: string): string {
  const frontmatter = frontmatterSection(text);
  if (frontmatter == null) {
    return text.startsWith('---') ? text : `${strippedMarkup(text)}\n`;
  }
  const head = text.slice(0, frontmatter.end + FRONTMATTER_CLOSING_LENGTH);
  const markup = strippedMarkup(text.slice(frontmatter.end + FRONTMATTER_CLOSING_LENGTH));
  return markup.length > 0 ? `${head}\n${markup}\n` : `${head}\n`;
}

function normalizedStyleBlock(block: string): string {
  const openingEnd = block.indexOf('>') + 1;
  const closingStart = block.toLowerCase().lastIndexOf('</style>');
  const css = block.slice(openingEnd, closingStart);
  return `${block.slice(0, openingEnd)}${normalizeCssSpacing(css)}${block.slice(closingStart)}`;
}

function strippedMarkup(markup: string): string {
  const segments: string[] = [];
  for (const segment of markup.split(protectedBlockPattern)) {
    if (/^<style\b/iu.test(segment)) {
      segments.push(normalizedStyleBlock(segment));
      continue;
    }
    if (protectedBlockStartPattern.test(segment)) {
      segments.push(segment);
      continue;
    }
    segments.push(segment.replaceAll(blankLinesPattern, '\n'));
  }
  return segments.join('').replace(leadingBlankLinesPattern, '').replace(/\n+$/u, '');
}

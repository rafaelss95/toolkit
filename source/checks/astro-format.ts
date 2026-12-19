import { frontmatterSection } from '#source/checks/astro-sections';
import { normalizeCssSpacing } from '#source/checks/css-spacing-rules';

const FRONTMATTER_CLOSING_LENGTH = 4;
const blankLinesPattern = /\n(?:[^\S\n]*\n)+/gu;
const leadingBlankLinesPattern = /^(?:[^\S\n]*\n)+/u;
const protectedBlockPattern = /<(pre|script|style|textarea)\b[^>]*>[\s\S]*?<\/\1>/giu;
const styleBlockStartPattern = /^<style\b/iu;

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
  let lastIndex = 0;
  for (const match of markup.matchAll(protectedBlockPattern)) {
    const [block] = match;
    const index = match.index;
    segments.push(
      strippedGap(markup.slice(lastIndex, index)),
      styleBlockStartPattern.test(block) ? normalizedStyleBlock(block) : block,
    );
    lastIndex = index + block.length;
  }
  segments.push(strippedGap(markup.slice(lastIndex)));
  return segments.join('').replace(leadingBlankLinesPattern, '').replace(/\n+$/u, '');
}

function strippedGap(text: string): string {
  return text.replaceAll(blankLinesPattern, '\n');
}

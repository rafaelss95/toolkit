import { frontmatterSection } from '#source/checks/astro-sections';
import { normalizeCssSpacing } from '#source/checks/css-spacing-rules';

const TRAILING_BLANK_LINES_PATTERN = /\n+$/u;
const FRONTMATTER_CLOSING_LENGTH = 4;
const BLANK_LINES_PATTERN = /\n(?:[^\S\n]*\n)+/gu;
const LEADING_BLANK_LINES_PATTERN = /^(?:[^\S\n]*\n)+/u;
const PROTECTED_BLOCK_PATTERN = /<(pre|script|style|textarea)\b[^>]*>[\s\S]*?<\/\1>/giu;
const STYLE_BLOCK_START_PATTERN = /^<style\b/iu;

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
  for (const match of markup.matchAll(PROTECTED_BLOCK_PATTERN)) {
    const [block] = match;
    const index = match.index;
    segments.push(
      strippedGap(markup.slice(lastIndex, index)),
      STYLE_BLOCK_START_PATTERN.test(block) ? normalizedStyleBlock(block) : block,
    );
    lastIndex = index + block.length;
  }
  segments.push(strippedGap(markup.slice(lastIndex)));
  return segments
    .join('')
    .replace(LEADING_BLANK_LINES_PATTERN, '')
    .replace(TRAILING_BLANK_LINES_PATTERN, '');
}

function strippedGap(text: string): string {
  return text.replaceAll(BLANK_LINES_PATTERN, '\n');
}

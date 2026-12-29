import { hasCssComment } from '#source/checks/css-text';
import { isSvgFile, relativePath } from '#source/checks/file-kinds';

const CHARACTER_DATA_PATTERN = /<!\[CDATA\[([\s\S]*?)\]\]>/gu;
const COMMENT_START = '<!--';
const COMMENT_START_OR_CONTENT_PATTERN =
  /<!--|<!\[CDATA\[[\s\S]*?\]\]>|<style\b(?:[^>]*[^>/])?>([\s\S]*?)<\/style>/gu;

export function svgProblems(root: string, filePath: string, text: string): ReadonlyArray<string> {
  const path = relativePath(root, filePath);
  if (!isSvgFile(path)) {
    return [];
  }
  const markup = text.trim();
  if (path.startsWith('public/')) {
    if (!markup.includes('<svg')) {
      return [`${path} must contain an <svg> root element`];
    }
    if (!markup.endsWith('</svg>')) {
      return [`${path} must end with a closing </svg> tag`];
    }
  }
  return hasComment(markup) ? [`${path} has a comment`] : [];
}

function hasComment(markup: string): boolean {
  return [...markup.matchAll(COMMENT_START_OR_CONTENT_PATTERN)].some(
    ([match, style]) => match === COMMENT_START || (style != null && hasStyleComment(style)),
  );
}

function hasStyleComment(style: string): boolean {
  return hasComment(style) || hasCssComment(style.replaceAll(CHARACTER_DATA_PATTERN, '$1'));
}

import { isSvgFile, relativePath } from '#source/checks/file-kinds';

export function svgProblems(root: string, filePath: string, text: string): ReadonlyArray<string> {
  const path = relativePath(root, filePath);
  if (!isSvgFile(path) || !path.startsWith('public/')) {
    return [];
  }
  const markup = text.trim();
  if (!markup.includes('<svg')) {
    return [`${path} must contain an <svg> root element`];
  }
  if (!markup.endsWith('</svg>')) {
    return [`${path} must end with a closing </svg> tag`];
  }
  if (markup.includes('<!--')) {
    return [`${path} has a comment`];
  }
  return [];
}

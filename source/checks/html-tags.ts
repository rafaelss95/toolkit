const ATTRIBUTE_PATTERN =
  /(?<name>[^\s"'/=>]+)(?:\s*=\s*(?:"(?<double>[^"]*)"|'(?<single>[^']*)'|(?<bare>[^\s"'>]+)))?/gu;
const SILENT_TEXT_PATTERN =
  /<!--.*?-->|(?<open><(?<tag>iframe|noembed|noframes|noscript|script|style|template|textarea|title|xmp)\b(?:"[^"]*"|'[^']*'|[^"'>])*>).*?<\/\k<tag>\s*>/gisu;
const TAG_PATTERN = /<(?<name>[a-z][\w-]*)(?<attributes>(?:"[^"]*"|'[^']*'|[^"'>])*)>/giu;

export function htmlTags(page: string): ReadonlyArray<HtmlTag> {
  return Array.from(
    page.replaceAll(SILENT_TEXT_PATTERN, '$<open>').matchAll(TAG_PATTERN),
    ({ groups }) => ({
      attributes: attributesOf(groups?.attributes ?? ''),
      name: (groups?.name ?? '').toLowerCase(),
    }),
  );
}

function attributesOf(text: string): ReadonlyMap<string, string> {
  return new Map(
    Array.from(text.matchAll(ATTRIBUTE_PATTERN), ({ groups }) => [
      (groups?.name ?? '').toLowerCase(),
      groups?.double ?? groups?.single ?? groups?.bare ?? '',
    ]),
  );
}

export type HtmlTag = { attributes: ReadonlyMap<string, string>; name: string };

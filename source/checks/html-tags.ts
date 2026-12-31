import { Parser } from 'htmlparser2';

const silentNames = new Set<string>([
  'iframe',
  'noembed',
  'noframes',
  'noscript',
  'template',
  'xmp',
]);

export function htmlTags(page: string): ReadonlyArray<HtmlTag> {
  const tags: HtmlTag[] = [];
  let silentDepth = 0;
  const parser = new Parser({
    onclosetag: (name): void => {
      silentDepth -= Number(silentNames.has(name));
    },
    onopentag: (name, attributes): void => {
      if (silentDepth === 0) {
        tags.push({ attributes: new Map(Object.entries(attributes)), name });
      }
      silentDepth += Number(silentNames.has(name));
    },
  });
  parser.end(page);
  return tags;
}

export type HtmlTag = { attributes: ReadonlyMap<string, string>; name: string };

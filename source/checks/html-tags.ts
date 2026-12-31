import type { DefaultTreeAdapterTypes } from 'parse5';
import { Parser } from 'htmlparser2';
import { defaultTreeAdapter, parse } from 'parse5';

export function htmlTags(page: string): ReadonlyArray<HtmlTag> {
  return tagsIn(parse(page));
}

export function markupTags(markup: string): ReadonlyArray<HtmlTag> {
  const tags: HtmlTag[] = [];
  const parser = new Parser({
    onopentag: (name, attributes): void => {
      tags.push({ attributes: new Map(Object.entries(attributes)), name });
    },
  });
  parser.end(markup);
  return tags;
}

function tagsIn(parent: DefaultTreeAdapterTypes.ParentNode): ReadonlyArray<HtmlTag> {
  const tags: HtmlTag[] = [];
  for (const node of parent.childNodes) {
    if (!defaultTreeAdapter.isElementNode(node)) {
      continue;
    }
    const attributes = new Map(node.attrs.map(({ name, value }) => [name, value]));
    tags.push({ attributes, name: node.tagName }, ...tagsIn(node));
  }
  return tags;
}

export type HtmlTag = { attributes: ReadonlyMap<string, string>; name: string };

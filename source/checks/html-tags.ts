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
  return parent.childNodes.flatMap((node) => {
    if (!defaultTreeAdapter.isElementNode(node)) {
      return [];
    }
    const attributes = new Map(node.attrs.map(({ name, value }) => [name, value]));
    return [{ attributes, name: node.tagName }, tagsIn(node)].flat();
  });
}

export type HtmlTag = { attributes: ReadonlyMap<string, string>; name: string };

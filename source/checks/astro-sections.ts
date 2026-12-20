import typescript from 'typescript';

const FRONTMATTER_CLOSING_FENCE = '\n---';
const FRONTMATTER_FENCE = '---';
const scriptPattern = /<script\b([^>]*)>([\s\S]*?)<\/script>/giu;
const stylePattern = /<style\b[^>]*>([\s\S]*?)<\/style>/giu;

export function frontmatterSection(text: string): ScriptSection | null {
  if (!text.startsWith(FRONTMATTER_FENCE)) {
    return null;
  }
  const end = text.indexOf(FRONTMATTER_CLOSING_FENCE, FRONTMATTER_FENCE.length);
  if (end === -1) {
    return null;
  }
  return {
    end,
    kind: typescript.ScriptKind.TS,
    start: FRONTMATTER_FENCE.length,
    text: text.slice(FRONTMATTER_FENCE.length, end),
  };
}

export function hasUnclosedFrontmatter(text: string): boolean {
  return text.startsWith(FRONTMATTER_FENCE) && frontmatterSection(text) == null;
}

export function scriptSections(text: string): ReadonlyArray<ScriptSection> {
  const sections: ScriptSection[] = [];
  for (const match of text.matchAll(scriptPattern)) {
    const [whole, attributes = '', body = ''] = match;
    const start = match.index + whole.indexOf('>') + 1;
    sections.push({
      end: start + body.length,
      kind: attributes.includes('tsx') ? typescript.ScriptKind.TSX : typescript.ScriptKind.TS,
      start,
      text: body,
    });
  }
  return sections;
}

export function styleSections(text: string): ReadonlyArray<string> {
  const sections: string[] = [];
  for (const [, body = ''] of text.matchAll(stylePattern)) {
    sections.push(body);
  }
  return sections;
}

export function templateText(text: string): string | null {
  if (!text.startsWith(FRONTMATTER_FENCE)) {
    return text;
  }
  const frontmatter = frontmatterSection(text);
  if (frontmatter == null) {
    return null;
  }
  const body = text.slice(frontmatter.end + FRONTMATTER_CLOSING_FENCE.length);
  return body.startsWith('\n') ? body.slice(1) : body;
}

export function withoutEmbeddedBlocks(text: string): string {
  return text
    .replaceAll(/<script\b[^>]*>[\s\S]*?<\/script>/giu, '')
    .replaceAll(/<style\b[^>]*>[\s\S]*?<\/style>/giu, '');
}

export type ScriptSection = {
  end: number;
  kind: typescript.ScriptKind;
  start: number;
  text: string;
};

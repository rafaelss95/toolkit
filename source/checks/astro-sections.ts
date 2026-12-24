import typescript from 'typescript';

const WHOLE_SCRIPT_PATTERN = /<script\b[^>]*>[\s\S]*?<\/script>/giu;
const WHOLE_STYLE_PATTERN = /<style\b[^>]*>[\s\S]*?<\/style>/giu;
const FRONTMATTER_CLOSING_FENCE = '\n---';
const FRONTMATTER_FENCE = '---';
const SCRIPT_PATTERN = /<script\b([^>]*)>([\s\S]*?)<\/script>/giu;
const STYLE_PATTERN = /<style\b[^>]*>([\s\S]*?)<\/style>/giu;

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
  for (const match of text.matchAll(SCRIPT_PATTERN)) {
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
  for (const [, body = ''] of text.matchAll(STYLE_PATTERN)) {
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
  return text.replaceAll(WHOLE_SCRIPT_PATTERN, '').replaceAll(WHOLE_STYLE_PATTERN, '');
}

export function withStyles(text: string, change: (style: string) => string): string {
  return text.replaceAll(STYLE_PATTERN, (whole: string, body: string) =>
    whole.replace(body, () => change(body)),
  );
}

export type ScriptSection = {
  end: number;
  kind: typescript.ScriptKind;
  start: number;
  text: string;
};

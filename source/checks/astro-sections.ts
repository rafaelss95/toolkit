import typescript from 'typescript';

const frontmatterClosingFence = '\n---';
const frontmatterFence = '---';
const SCRIPT_PATTERN = /<script\b([^>]*)>([\s\S]*?)<\/script>/giu;
const STYLE_PATTERN = /<style\b[^>]*>([\s\S]*?)<\/style>/giu;

export function frontmatterSection(text: string): ScriptSection | null {
  if (!text.startsWith(frontmatterFence)) {
    return null;
  }
  const end = text.indexOf(frontmatterClosingFence, frontmatterFence.length);
  if (end === -1) {
    return null;
  }
  return {
    end,
    kind: typescript.ScriptKind.TS,
    start: frontmatterFence.length,
    text: text.slice(frontmatterFence.length, end),
  };
}

export function hasUnclosedFrontmatter(text: string): boolean {
  return text.startsWith(frontmatterFence) && frontmatterSection(text) == null;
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
  if (!text.startsWith(frontmatterFence)) {
    return text;
  }
  const frontmatter = frontmatterSection(text);
  if (frontmatter == null) {
    return null;
  }
  const body = text.slice(frontmatter.end + frontmatterClosingFence.length);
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

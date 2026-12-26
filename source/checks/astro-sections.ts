import typescript from 'typescript';

const COMMENT_PATTERN = /<!--[\s\S]*?-->/gu;
const DOCTYPE_PATTERN = /<!doctype\b[^>]*>/giu;
const FRONTMATTER_CLOSING_FENCE = '\n---';
const FRONTMATTER_FENCE = '---';
const GENERIC_ARROW_PATTERN = /(?<![\w$])<([A-Z]\w*)>\(/gu;
const PROPS_PATTERN = /\bProps\b/u;
const SCRIPT_PATTERN = /<script\b((?:[^>]*[^>/])?)>([\s\S]*?)<\/script>/giu;
const STYLE_PATTERN = /<style\b[^>]*>([\s\S]*?)<\/style>/giu;

export function componentProgramText(text: string): string {
  const frontmatter = frontmatterSection(text);
  const template =
    frontmatter == null ? text : text.slice(frontmatter.end + FRONTMATTER_CLOSING_FENCE.length);
  const markup = template
    .replaceAll(SCRIPT_PATTERN, (whole) => `<></>${lineBreaksOf(whole)}`)
    .replaceAll(STYLE_PATTERN, (whole) => `<></>${lineBreaksOf(whole)}`)
    .replaceAll(COMMENT_PATTERN, lineBreaksOf)
    .replaceAll(DOCTYPE_PATTERN, lineBreaksOf);
  const script =
    frontmatter == null ? '' : `${frontmatter.text.replaceAll(GENERIC_ARROW_PATTERN, '<$1,>(')}\n;`;
  const propsType = PROPS_PATTERN.test(script)
    ? "declare const Astro: import('astro').AstroGlobal<Props>;"
    : '';
  return `${script}<>${markup}</>;${propsType}`;
}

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

function lineBreaksOf(text: string): string {
  return '\n'.repeat(text.split('\n').length - 1);
}

export function scriptSections(text: string): ReadonlyArray<ScriptSection> {
  const bodyStart = frontmatterSection(text)?.end ?? 0;
  const sections: ScriptSection[] = [];
  for (const match of text.slice(bodyStart).matchAll(SCRIPT_PATTERN)) {
    const [whole, attributes = '', body = ''] = match;
    const start = bodyStart + match.index + whole.indexOf('>') + 1;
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
  return text.replaceAll(SCRIPT_PATTERN, '').replaceAll(STYLE_PATTERN, '');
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

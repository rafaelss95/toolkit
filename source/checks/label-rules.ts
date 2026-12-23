import { isMarkupFile } from '#source/checks/file-kinds';

const OUTER_QUOTE_PATTERN = /^["']|["']$/gu;
const FIELD_PATTERN = /<(?:input|select|textarea)\b[^>]*>/giu;
const labelFreeInputTypes = new Set<string>(['button', 'hidden', 'image', 'reset', 'submit']);
const LABEL_PATTERN = /<label\b([^>]*)>[\s\S]*?<\/label\s*>/giu;
const SPREAD_PATTERN = /\{\s*\.\.\./u;

export function labelProblems(filePath: string, text: string): ReadonlyArray<string> {
  if (!isMarkupFile(filePath)) {
    return [];
  }
  const labeledIds = new Set<string>();
  const labelRanges: LabelRange[] = [];
  for (const match of text.matchAll(LABEL_PATTERN)) {
    const [label, attributes = ''] = match;
    const target = attributeValue(attributes, 'for');
    if (target != null) {
      labeledIds.add(target);
    }
    labelRanges.push({ end: match.index + label.length, start: match.index });
  }
  const problems: string[] = [];
  for (const match of text.matchAll(FIELD_PATTERN)) {
    const [field] = match;
    const isInsideLabel = labelRanges.some(
      ({ end, start }) => start < match.index && match.index < end,
    );
    if (isInsideLabel || isLabeled(field, labeledIds)) {
      continue;
    }
    problems.push(`${filePath} has a form field without a label: ${field}`);
  }
  return problems;
}

function attributeValue(tag: string, name: string): string | null {
  const pattern = new RegExp(`\\s${name}=("[^"]*"|'[^']*'|\\{[^}]*\\})`, 'u');
  const [, value = null] = pattern.exec(` ${tag}`) ?? [];
  return value?.replaceAll(OUTER_QUOTE_PATTERN, '') ?? null;
}

function isLabeled(field: string, labeledIds: ReadonlySet<string>): boolean {
  const type = attributeValue(field, 'type');
  const id = attributeValue(field, 'id');
  const hasAriaName =
    attributeValue(field, 'aria-label') != null || attributeValue(field, 'aria-labelledby') != null;
  const hasLabel = hasAriaName || (id != null && labeledIds.has(id));
  return SPREAD_PATTERN.test(field) || (type != null && labelFreeInputTypes.has(type)) || hasLabel;
}

type LabelRange = { end: number; start: number };

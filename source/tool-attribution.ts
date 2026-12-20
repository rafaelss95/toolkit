const attributionPatterns = [
  /^co-authored-by:.*\b(?:aider|anthropic|claude|codex|copilot|cursor|devin|gemini|openai)\b/iu,
  /^claude-session:/iu,
  /^(?:🤖\s*)?_?(?:created|generated|made|written) (?:by|using|with) \[?(?:aider|chatgpt|claude|codex|copilot|cursor|devin|gemini)\b/iu,
] as const;
const SEPARATOR_PATTERN = /^-{3,}$/u;

export function attributionLines(text: string): ReadonlyArray<string> {
  return text.split('\n').filter((line) => isAttribution(line));
}

export function withoutAttribution(text: string): string {
  const lines = text.split('\n').filter((line) => !isAttribution(line));
  while (lines.length > 0 && isEmptyEnding(lines.at(-1) ?? '')) {
    lines.pop();
  }
  return lines.length === 0 ? '' : `${lines.join('\n')}\n`;
}

function isAttribution(line: string): boolean {
  const trimmed = line.trim();
  return attributionPatterns.some((pattern) => pattern.test(trimmed));
}

function isEmptyEnding(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.length === 0 || SEPARATOR_PATTERN.test(trimmed);
}

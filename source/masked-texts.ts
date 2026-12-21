const HIDDEN_TEXT = '***';
const workflowEscapes = [
  ['%', '%25'],
  ['\r', '%0D'],
  ['\n', '%0A'],
] as const;

export function maskCommand(text: string): string {
  let escaped = text;
  for (const [character, escape] of workflowEscapes) {
    escaped = escaped.replaceAll(character, escape);
  }
  return `::add-mask::${escaped}\n`;
}

export function redactedText(text: string, maskedTexts: ReadonlyArray<string>): string {
  let redacted = text;
  for (const masked of maskedTexts) {
    if (masked.length === 0) {
      continue;
    }
    redacted = redacted.replaceAll(masked, HIDDEN_TEXT);
  }
  return redacted;
}

const CHARACTER_PATTERN = /[^\n]/gu;
const CODE_BLOCK_PATTERN =
  /^[ \t]*(`{3,}(?!`)|~{3,}(?!~))[^\n`]*\n(?:.*?\n)??[ \t]*\1[`~]*[ \t]*$/gmsu;

export function withoutCodeBlocks(text: string): string {
  return text.replaceAll(CODE_BLOCK_PATTERN, (code) =>
    code.replaceAll(CHARACTER_PATTERN, (character) => ' '.repeat(character.length)),
  );
}

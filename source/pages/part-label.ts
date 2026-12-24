const NAME_LENGTH_IN_CHARACTERS = 40;
const SPACE_PATTERN = /\s+/gu;

export function partLabel({ classNames, localName, text }: NamedPart): string {
  const ownClassNames = classNames.filter((className) => !className.startsWith('astro-'));
  const name = shortText(text);
  const label = [localName, ...ownClassNames].join('.');
  return name.length === 0 ? label : `${label} "${name}"`;
}

export function shortText(text: string): string {
  return text.replaceAll(SPACE_PATTERN, ' ').trim().slice(0, NAME_LENGTH_IN_CHARACTERS).trim();
}

export type NamedPart = { classNames: ReadonlyArray<string>; localName: string; text: string };

const CAPITAL_PATTERN = /[A-Z]/gu;
const CHECK_ENDING_PATTERN = /Problems$/u;

export function checkName(check: NamedCheck): string {
  return check.name
    .replace(CHECK_ENDING_PATTERN, '')
    .replaceAll(CAPITAL_PATTERN, (letter) => `-${letter.toLowerCase()}`);
}

export function pageSelection(
  names: ReadonlyArray<string>,
  { checkNames, pageNames }: SelectableNames,
): PageSelection {
  const chosenChecks = names.filter((name) => checkNames.includes(name));
  const chosenPages = names.filter((name) => pageNames.includes(name));
  const unknownNames = names.filter(
    (name) => !checkNames.includes(name) && !pageNames.includes(name),
  );
  return {
    checkNames: new Set(chosenChecks.length === 0 ? checkNames : chosenChecks),
    pageNames: new Set(chosenPages.length === 0 ? pageNames : chosenPages),
    problems: unknownNames.map(
      (name) =>
        `${name} is not a page or a check, choose from ${[pageNames, checkNames].flat().join(', ')}`,
    ),
  };
}

export type NamedCheck = { name: string };

export type PageSelection = {
  checkNames: ReadonlySet<string>;
  pageNames: ReadonlySet<string>;
  problems: ReadonlyArray<string>;
};

export type SelectableNames = {
  checkNames: ReadonlyArray<string>;
  pageNames: ReadonlyArray<string>;
};

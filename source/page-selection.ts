const CAPITAL_PATTERN = /[A-Z]/gu;
const CHECK_ENDING_PATTERN = /Problems$/u;

export function checkName(check: NamedCheck): string {
  return check.name
    .replace(CHECK_ENDING_PATTERN, '')
    .replaceAll(CAPITAL_PATTERN, (letter) => `-${letter.toLowerCase()}`);
}

export function pageName({ name, path }: NamedPage): string {
  return name ?? path;
}

export function pageSelection<T extends NamedPage>(
  names: ReadonlyArray<string>,
  { checkNames, pages }: SelectableNames<T>,
): PageSelection<T> {
  const chosenChecks = names.filter((name) => checkNames.includes(name));
  const otherNames = names.filter((name) => !checkNames.includes(name));
  const chosenPages = pages.filter((page) => otherNames.some((name) => isNameOf(page, name)));
  const unknownNames = otherNames.filter((name) => !pages.some((page) => isNameOf(page, name)));
  const pageNames = pages.map((page) =>
    checkNames.includes(pageName(page)) ? page.path : pageName(page),
  );
  return {
    checkNames: new Set(chosenChecks.length === 0 ? checkNames : chosenChecks),
    pages: chosenPages.length === 0 ? pages : chosenPages,
    problems: unknownNames.map(
      (name) =>
        `${name} is not a page or a check, choose from ${[pageNames, checkNames].flat().join(', ')}`,
    ),
  };
}

function isNameOf(page: NamedPage, name: string): boolean {
  return page.name === name || page.path === name;
}

export type NamedCheck = { name: string };

export type NamedPage = { name: string | null; path: string };

export type PageSelection<T extends NamedPage> = {
  checkNames: ReadonlySet<string>;
  pages: ReadonlyArray<T>;
  problems: ReadonlyArray<string>;
};

export type SelectableNames<T extends NamedPage> = {
  checkNames: ReadonlyArray<string>;
  pages: ReadonlyArray<T>;
};

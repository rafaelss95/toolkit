import type { Locator } from '@playwright/test';

const NAME_LENGTH_IN_CHARACTERS = 40;
const SPACE_PATTERN = /\s+/gu;
const shares = [{ share: 0.5 }, { share: 0.25 }, { share: 0.75 }] as const;
const pointShares = shares.flatMap(({ share: topShare }) =>
  shares.map(({ share: leftShare }) => ({ leftShare, topShare })),
);

export async function controlLabel(control: Locator): Promise<string> {
  const { localName, name } = await control.evaluate(readControl);
  const text = name.replaceAll(SPACE_PATTERN, ' ').trim().slice(0, NAME_LENGTH_IN_CHARACTERS);
  return `<${localName}> "${text}"`;
}

export function controlPoints(control: Locator): Promise<ReadonlyArray<ControlPoint>> {
  return control.evaluate(centeredPoints, pointShares);
}

export function partLabel({ classNames, localName }: PagePart): string {
  const className = classNames.find((name) => !name.startsWith('astro-'));
  return className == null ? `<${localName}>` : `<${localName} class="${className}">`;
}

function centeredPoints(
  control: Element,
  sharesOfBox: ReadonlyArray<PointShare>,
): ReadonlyArray<ControlPoint> {
  const nativeBoxInPixels = 13;
  const { height, width } = control.getBoundingClientRect();
  const isLayer = control.matches('input') && Math.min(height, width) > nativeBoxInPixels;
  const seen = isLayer ? control.parentElement : control;
  if (
    !control.checkVisibility({ visibilityProperty: true }) ||
    seen?.checkVisibility({ opacityProperty: true }) !== true
  ) {
    return [];
  }
  control.scrollIntoView({ behavior: 'instant', block: 'center' });
  const pointsOf = (line: DOMRect): ReadonlyArray<ControlPoint> => {
    const points = sharesOfBox.map(({ leftShare, topShare }) => ({
      leftInPixels: Math.floor(line.left + line.width * leftShare),
      topInPixels: Math.floor(line.top + line.height * topShare),
    }));
    return points.filter(
      ({ leftInPixels, topInPixels }, index) =>
        index === 0 || document.elementFromPoint(leftInPixels, topInPixels) != null,
    );
  };
  const shownPoints = (points: ReadonlyArray<ControlPoint>): ReadonlyArray<ControlPoint> => {
    const layers = points.map(({ leftInPixels, topInPixels }) =>
      document
        .elementsFromPoint(leftInPixels, topInPixels)
        .findIndex((element) => control.contains(element)),
    );
    return layers.includes(-1)
      ? points.filter((point) => layers[points.indexOf(point)] === 0)
      : points;
  };
  const lines = [...control.getClientRects()]
    .filter((line) => line.height * line.width > 0)
    .toSorted((one, other) => other.height * other.width - one.height * one.width)
    .map((line) => pointsOf(line));
  const shown = lines.flatMap((points) => shownPoints(points));
  const [largestLinePoints = []] = lines;
  return shown.length === 0 ? largestLinePoints : shown;
}

function readControl(control: HTMLElement): NamedControl {
  const isField = control instanceof HTMLInputElement || control instanceof HTMLSelectElement;
  const [label] = isField ? (control.labels ?? []) : [];
  return {
    localName: control.localName,
    name: control.ariaLabel ?? label?.textContent ?? control.textContent ?? '',
  };
}

export type ControlPoint = { leftInPixels: number; topInPixels: number };

type NamedControl = { localName: string; name: string };

export type PagePart = { classNames: ReadonlyArray<string>; localName: string };

type PointShare = { leftShare: number; topShare: number };

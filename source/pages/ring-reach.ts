import { numberFrom } from '#helpers/parsed-number.js';

const LENGTH_PATTERN = /-?\d*\.?\d+px/gu;
const LAYER_PATTERN = /,(?![^(]*\))/u;
const TOLERANCE_IN_PIXELS = 0.5;

export function isRingCut({ box, clipBoxes, outlineReach, restingShadow, shadow }: Ring): boolean {
  const resting = shadowLayers(restingShadow);
  const reach = sideReach(
    outlineReach,
    shadowLayers(shadow).filter((layer) => !resting.includes(layer)),
  );
  return clipBoxes.some((clip) => isCutAcross(clip, box, reach) || isCutDown(clip, box, reach));
}

export function sideReach(outlineReach: number, layers: ReadonlyArray<string>): Edges {
  let bottom = outlineReach;
  let left = outlineReach;
  let right = outlineReach;
  let top = outlineReach;
  for (const layer of layers) {
    if (layer.includes('inset')) {
      continue;
    }
    const [across = 0, down = 0, blur = 0, spread = 0] = Array.from(
      layer.match(LENGTH_PATTERN) ?? [],
      (length) => numberFrom(length.replace('px', '')),
    );
    const growth = Math.abs(blur) + spread;
    bottom = Math.max(bottom, growth + down);
    left = Math.max(left, growth - across);
    right = Math.max(right, growth + across);
    top = Math.max(top, growth - down);
  }
  return {
    bottom: bottom - TOLERANCE_IN_PIXELS,
    left: left - TOLERANCE_IN_PIXELS,
    right: right - TOLERANCE_IN_PIXELS,
    top: top - TOLERANCE_IN_PIXELS,
  };
}

function isCutAcross(clip: ClipBox, box: Edges, reach: Edges): boolean {
  const isLeftCut = reach.left > 0 && box.left - reach.left < clip.left;
  const isRightCut = reach.right > 0 && box.right + reach.right > clip.right;
  return clip.isClippedAcross && (isLeftCut || isRightCut);
}

function isCutDown(clip: ClipBox, box: Edges, reach: Edges): boolean {
  const isTopCut = reach.top > 0 && box.top - reach.top < clip.top;
  const isBottomCut = reach.bottom > 0 && box.bottom + reach.bottom > clip.bottom;
  return clip.isClippedDown && (isTopCut || isBottomCut);
}

function shadowLayers(shadow: string): ReadonlyArray<string> {
  return shadow === 'none' ? [] : shadow.split(LAYER_PATTERN).map((layer) => layer.trim());
}

export type ClipBox = Edges & ClipSides;

type ClipSides = { isClippedAcross: boolean; isClippedDown: boolean };

type Edges = { bottom: number; left: number; right: number; top: number };

export type Ring = {
  box: Edges;
  clipBoxes: ReadonlyArray<ClipBox>;
  outlineReach: number;
  restingShadow: string;
  shadow: string;
};

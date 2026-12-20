const lengthPattern = /-?[\d.]+px/gu;
const layerPattern = /,(?![^(]*\))/u;
const TOLERANCE_IN_PIXELS = 0.5;

export function isRingCut({ box, clipBoxes, outlineReach, shadow }: Ring): boolean {
  const reach = Math.max(outlineReach, shadowReach(shadow)) - TOLERANCE_IN_PIXELS;
  if (reach <= 0) {
    return false;
  }
  return clipBoxes.some(
    (clip) =>
      (clip.isClippedAcross && (box.left - reach < clip.left || box.right + reach > clip.right)) ||
      (clip.isClippedDown && (box.top - reach < clip.top || box.bottom + reach > clip.bottom)),
  );
}

export function shadowReach(shadow: string): number {
  if (shadow === 'none') {
    return 0;
  }
  const reaches = shadow.split(layerPattern).map((layer) => {
    if (layer.includes('inset')) {
      return 0;
    }
    const [across = 0, down = 0, blur = 0, spread = 0] = Array.from(
      layer.match(lengthPattern) ?? [],
      (length) => Math.abs(Number(length.replace('px', ''))),
    );
    return Math.max(across, down) + blur + spread;
  });
  return Math.max(0, ...reaches);
}

export type ClipBox = Edges & ClipSides;

type ClipSides = { isClippedAcross: boolean; isClippedDown: boolean };

type Edges = { bottom: number; left: number; right: number; top: number };

export type Ring = {
  box: Edges;
  clipBoxes: ReadonlyArray<ClipBox>;
  outlineReach: number;
  shadow: string;
};

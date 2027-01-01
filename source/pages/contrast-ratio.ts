const BLUE_WEIGHT_RATIO = 0.0722;
const FLARE_RATIO = 0.05;
const GAMMA_NUMBER = 2.4;
const GREEN_WEIGHT_RATIO = 0.7152;
const LINEAR_DIVISOR = 12.92;
const LINEAR_LIMIT_RATIO = 0.04045;
const MAXIMUM_CHANNEL_NUMBER = 255;
const RED_WEIGHT_RATIO = 0.2126;
const SCALE_DIVISOR = 1.055;
const SCALE_SHIFT_RATIO = 0.055;

export function contrastRatio(
  inkChannels: ReadonlyArray<number>,
  backgroundChannels: ReadonlyArray<number>,
): number {
  const luminances = [luminance(inkChannels), luminance(backgroundChannels)] as const;
  return (Math.max(...luminances) + FLARE_RATIO) / (Math.min(...luminances) + FLARE_RATIO);
}

export function weakLetterShare(
  backgrounds: ReadonlyArray<LetterBackground>,
  { alpha, channels: inkChannels }: TextInk,
  requiredRatio: number,
): number {
  let letterCount = 0;
  let weakCount = 0;
  for (const { channels, pixelCount } of backgrounds) {
    const letterChannels = channels.map(
      (value, index) => (inkChannels[index] ?? 0) * alpha + value * (1 - alpha),
    );
    letterCount += pixelCount;
    weakCount += contrastRatio(letterChannels, channels) < requiredRatio ? pixelCount : 0;
  }
  return letterCount === 0 ? 0 : weakCount / letterCount;
}

function luminance(channels: ReadonlyArray<number>): number {
  const [red = 0, green = 0, blue = 0] = channels.map((value) => {
    const share = value / MAXIMUM_CHANNEL_NUMBER;
    return share <= LINEAR_LIMIT_RATIO
      ? share / LINEAR_DIVISOR
      : ((share + SCALE_SHIFT_RATIO) / SCALE_DIVISOR) ** GAMMA_NUMBER;
  });
  return red * RED_WEIGHT_RATIO + green * GREEN_WEIGHT_RATIO + blue * BLUE_WEIGHT_RATIO;
}

export type LetterBackground = { channels: ReadonlyArray<number>; pixelCount: number };

export type TextInk = { alpha: number; channels: ReadonlyArray<number> };

const blueWeightRatio = 0.0722;
const flareRatio = 0.05;
const gammaNumber = 2.4;
const greenWeightRatio = 0.7152;
const linearDivisor = 12.92;
const linearLimitRatio = 0.04045;
const maximumChannelNumber = 255;
const redWeightRatio = 0.2126;
const scaleDivisor = 1.055;
const scaleShiftRatio = 0.055;

export function contrastRatio(one: ReadonlyArray<number>, other: ReadonlyArray<number>): number {
  const luminances = [luminance(one), luminance(other)] as const;
  return (Math.max(...luminances) + flareRatio) / (Math.min(...luminances) + flareRatio);
}

export function weakLetterShare(
  backgrounds: ReadonlyArray<LetterBackground>,
  { alpha, channels: inkChannels }: TextInk,
  requiredRatio: number,
): number {
  let letterCount = 0;
  let weakCount = 0;
  for (const { channels, pixelCount } of backgrounds) {
    const letter = channels.map(
      (value, index) => (inkChannels[index] ?? 0) * alpha + value * (1 - alpha),
    );
    letterCount += pixelCount;
    weakCount += contrastRatio(letter, channels) < requiredRatio ? pixelCount : 0;
  }
  return letterCount === 0 ? 0 : weakCount / letterCount;
}

function luminance(channels: ReadonlyArray<number>): number {
  const [red = 0, green = 0, blue = 0] = channels.map((value) => {
    const share = value / maximumChannelNumber;
    return share <= linearLimitRatio
      ? share / linearDivisor
      : ((share + scaleShiftRatio) / scaleDivisor) ** gammaNumber;
  });
  return red * redWeightRatio + green * greenWeightRatio + blue * blueWeightRatio;
}

export type LetterBackground = { channels: ReadonlyArray<number>; pixelCount: number };

export type TextInk = { alpha: number; channels: ReadonlyArray<number> };

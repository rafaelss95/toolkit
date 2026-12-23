import type { Page } from '@playwright/test';

const ALLOWED_PIXEL_COUNT = 100;
const IMAGE_PREFIX = 'data:image/png;base64,';

export async function pictureDifference(
  page: Page,
  saved: Buffer,
  current: Buffer,
): Promise<PictureDifference | null> {
  if (saved.equals(current)) {
    return null;
  }
  const { differenceAddress, differingPixelCount, sizes } = await page.evaluate(comparedPictures, {
    currentAddress: `${IMAGE_PREFIX}${current.toString('base64')}`,
    savedAddress: `${IMAGE_PREFIX}${saved.toString('base64')}`,
  });
  if (sizes.saved !== sizes.current) {
    return { image: null, text: `goes from ${sizes.saved} to ${sizes.current} pixels` };
  }
  return differingPixelCount <= ALLOWED_PIXEL_COUNT
    ? null
    : {
        image: Buffer.from(differenceAddress.replace(IMAGE_PREFIX, ''), 'base64'),
        text: `changes in ${String(differingPixelCount)} pixels`,
      };
}

async function comparedPictures({
  currentAddress,
  savedAddress,
}: PictureAddresses): Promise<ComparedPictures> {
  const channelCount = 4;
  const markedInk = { alpha: 255, blue: 90, green: 0, red: 255 } as const;
  const paleAlpha = 60;
  const visibleDifference = 8;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const pixelsOf = async (address: string): Promise<ImageData> => {
    const response = await fetch(address);
    const bitmap = await createImageBitmap(await response.blob());
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    context?.drawImage(bitmap, 0, 0);
    return (
      context?.getImageData(0, 0, bitmap.width, bitmap.height) ??
      new ImageData(bitmap.width, bitmap.height)
    );
  };
  const saved = await pixelsOf(savedAddress);
  const current = await pixelsOf(currentAddress);
  const sizes = {
    current: `${String(current.width)}x${String(current.height)}`,
    saved: `${String(saved.width)}x${String(saved.height)}`,
  };
  if (sizes.current !== sizes.saved) {
    return { differenceAddress: '', differingPixelCount: 0, sizes };
  }
  let differingPixelCount = 0;
  for (let offset = 0; offset < current.data.length; offset += channelCount) {
    const savedColor = saved.data.subarray(offset, offset + channelCount);
    const isDifferent = current.data
      .subarray(offset, offset + channelCount)
      .some((value, channel) => Math.abs(value - (savedColor[channel] ?? 0)) > visibleDifference);
    if (isDifferent) {
      differingPixelCount += 1;
      current.data.set([markedInk.red, markedInk.green, markedInk.blue, markedInk.alpha], offset);
      continue;
    }
    current.data[offset + channelCount - 1] = paleAlpha;
  }
  context?.putImageData(current, 0, 0);
  return { differenceAddress: canvas.toDataURL('image/png'), differingPixelCount, sizes };
}

type ComparedPictures = {
  differenceAddress: string;
  differingPixelCount: number;
  sizes: PictureSizes;
};

type PictureAddresses = { currentAddress: string; savedAddress: string };

export type PictureDifference = { image: Buffer | null; text: string };

type PictureSizes = { current: string; saved: string };

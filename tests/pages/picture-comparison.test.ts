import { expect, test } from 'vitest';
import { pictureDifference } from '#source/pages/picture-comparison';
import { solidImage } from '#tests/pages/fixture-image';
import { emptyPage } from '#tests/pages/fixture-page';

const size = { heightInPixels: 20, widthInPixels: 30 } as const;
const grape = solidImage({ ...size, colorBytes: '78285a' });

test('the same picture and one that only changes by a hair look the same', async () => {
  const page = await emptyPage();
  await expect(pictureDifference(page, grape, grape)).resolves.toBeNull();
  const almostGrape = solidImage({ ...size, colorBytes: '7a2a5c' });
  await expect(pictureDifference(page, grape, almostGrape)).resolves.toBeNull();
});

test('a few pixels that change do not count', async () => {
  const page = await emptyPage();
  const small = { heightInPixels: 10, widthInPixels: 10 };
  await expect(
    pictureDifference(
      page,
      solidImage({ ...small, colorBytes: '000000' }),
      solidImage({ ...small, colorBytes: 'ffffff' }),
    ),
  ).resolves.toBeNull();
});

test('a picture with another color or another size is different', async () => {
  const page = await emptyPage();
  const pear = solidImage({ ...size, colorBytes: 'b4c83c' });
  const difference = await pictureDifference(page, grape, pear);
  expect(difference?.text).toBe('changes in 600 pixels');
  expect(String(difference?.image?.subarray(1, 'PNG'.length + 1))).toBe('PNG');
  const taller = solidImage({ ...size, colorBytes: '78285a', heightInPixels: 40 });
  await expect(pictureDifference(page, grape, taller)).resolves.toStrictEqual({
    image: null,
    text: 'goes from 30x20 to 30x40 pixels',
  });
});

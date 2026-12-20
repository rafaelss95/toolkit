import { execFileSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

const CHANNEL_COUNT = 3;
const COMPARISON_HEIGHT_IN_PIXELS = 480;
const COMPARISON_WIDTH_IN_PIXELS = 360;
const MAXIMUM_DIFFERING_PIXEL_SHARE = 0.001;
const VISIBLE_CHANNEL_DIFFERENCE = 32;
const pictureExtensions = ['.jpg', '.mp4', '.png', '.webp'] as const;

export function hasSameLook(root: string, file: string): boolean {
  const folder = mkdtempSync(join(tmpdir(), 'committed-picture-'));
  try {
    const committedPath = join(folder, `committed${extname(file)}`);
    if (!saveCommittedFile(root, file, committedPath)) {
      return false;
    }
    return isNearlyEqual(
      decodedPixels(committedPath, join(folder, 'committed.rgb')),
      decodedPixels(join(root, file), join(folder, 'current.rgb')),
    );
  } catch {
    return false;
  } finally {
    rmSync(folder, { force: true, recursive: true });
  }
}

export function isNearlyEqual(
  one: Uint8Array,
  other: Uint8Array,
  framePixelCount = COMPARISON_HEIGHT_IN_PIXELS * COMPARISON_WIDTH_IN_PIXELS,
): boolean {
  if (one.length !== other.length) {
    return false;
  }
  const allowedPixelCount = Math.floor(framePixelCount * MAXIMUM_DIFFERING_PIXEL_SHARE);
  let differingPixelCount = 0;
  for (let pixel = 0; pixel * CHANNEL_COUNT < one.length; pixel += 1) {
    if (pixel % framePixelCount === 0) {
      differingPixelCount = 0;
    }
    if (!isVisiblyDifferent(one, other, pixel * CHANNEL_COUNT)) {
      continue;
    }
    differingPixelCount += 1;
    if (differingPixelCount > allowedPixelCount) {
      return false;
    }
  }
  return true;
}

export function isPictureFile(file: string): boolean {
  return pictureExtensions.some((extension) => file.endsWith(extension));
}

function decodedPixels(path: string, rawPath: string): Buffer {
  execFileSync(
    'ffmpeg',
    [
      ['-v', 'error', '-i', path],
      [
        '-vf',
        [
          `scale=${String(COMPARISON_WIDTH_IN_PIXELS)}:${String(COMPARISON_HEIGHT_IN_PIXELS)}:force_original_aspect_ratio=decrease`,
          `pad=${String(COMPARISON_WIDTH_IN_PIXELS)}:${String(COMPARISON_HEIGHT_IN_PIXELS)}`,
        ].join(','),
      ],
      ['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-y', rawPath],
    ].flat(),
  );
  return readFileSync(rawPath);
}

function isVisiblyDifferent(one: Uint8Array, other: Uint8Array, start: number): boolean {
  for (let channel = 0; channel < CHANNEL_COUNT; channel += 1) {
    const index = start + channel;
    if (Math.abs((one[index] ?? 0) - (other[index] ?? 0)) > VISIBLE_CHANNEL_DIFFERENCE) {
      return true;
    }
  }
  return false;
}

function saveCommittedFile(root: string, file: string, path: string): boolean {
  const descriptor = openSync(path, 'w');
  try {
    execFileSync('git', ['show', `HEAD:${file}`], {
      cwd: root,
      stdio: ['ignore', descriptor, 'ignore'],
    });
    return true;
  } catch {
    return false;
  } finally {
    closeSync(descriptor);
  }
}

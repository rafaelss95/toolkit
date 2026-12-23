import { execFileSync } from 'node:child_process';
import { closeSync, mkdtempSync, openSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

const channelCount = 3;
const comparisonHeightInPixels = 480;
const comparisonWidthInPixels = 360;
const maximumDifferingPixelShare = 0.001;
const visibleChannelDifference = 32;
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
  framePixelCount = comparisonHeightInPixels * comparisonWidthInPixels,
): boolean {
  if (one.length !== other.length) {
    return false;
  }
  const allowedPixelCount = Math.floor(framePixelCount * maximumDifferingPixelShare);
  let differingPixelCount = 0;
  for (let pixel = 0; pixel * channelCount < one.length; pixel += 1) {
    if (pixel % framePixelCount === 0) {
      differingPixelCount = 0;
    }
    if (!isVisiblyDifferent(one, other, pixel * channelCount)) {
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
          `scale=${String(comparisonWidthInPixels)}:${String(comparisonHeightInPixels)}:force_original_aspect_ratio=decrease`,
          `pad=${String(comparisonWidthInPixels)}:${String(comparisonHeightInPixels)}`,
        ].join(','),
      ],
      ['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-y', rawPath],
    ].flat(),
  );
  return readFileSync(rawPath);
}

function isVisiblyDifferent(one: Uint8Array, other: Uint8Array, start: number): boolean {
  for (let channel = 0; channel < channelCount; channel += 1) {
    const index = start + channel;
    if (Math.abs((one[index] ?? 0) - (other[index] ?? 0)) > visibleChannelDifference) {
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

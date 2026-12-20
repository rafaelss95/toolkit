import type { Page } from '@playwright/test';
import { visitEveryScreen } from '#source/pages/page-scroll';

export async function earlyVideoProblems(page: Page): Promise<ReadonlyArray<string>> {
  const paths = await page.evaluate(earlyVideos);
  return paths.map(
    (path) =>
      `downloads ${path} before the visitor reaches it, give the video preload="none" and start it when it shows`,
  );
}

export async function videoMotionProblems(page: Page): Promise<ReadonlyArray<string>> {
  const paths = new Set<string>();
  await visitEveryScreen(page, async () => {
    for (const path of await page.evaluate(playingVideos)) {
      paths.add(path);
    }
  });
  return Array.from(
    paths,
    (path) => `plays ${path} with reduced motion on, wait for the visitor to press play`,
  );
}

function earlyVideos(): ReadonlyArray<string> {
  const paths = new Set<string>();
  for (const video of document.querySelectorAll('video')) {
    const { bottom, height, left, right, top } = video.getBoundingClientRect();
    const isPastTheStart = height > 0 && bottom > 0 && right > 0;
    const isOnScreen =
      isPastTheStart && top < globalThis.innerHeight && left < globalThis.innerWidth;
    const isDownloading =
      video.readyState !== HTMLMediaElement.HAVE_NOTHING ||
      video.networkState === HTMLMediaElement.NETWORK_LOADING;
    if (isOnScreen || !isDownloading || video.currentSrc.length === 0) {
      continue;
    }
    paths.add(new URL(video.currentSrc).pathname);
  }
  return [...paths];
}

async function playingVideos(): Promise<ReadonlyArray<string>> {
  const limitInMilliseconds = 2000;
  const starts: Promise<unknown>[] = [];
  for (const video of document.querySelectorAll('video')) {
    if (!video.autoplay || video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
      continue;
    }
    starts.push(
      new Promise((resolve) => {
        video.addEventListener('playing', resolve, { once: true });
        globalThis.setTimeout(resolve, limitInMilliseconds);
      }),
    );
  }
  await Promise.all(starts);
  const paths: string[] = [];
  for (const video of document.querySelectorAll('video')) {
    const isStarting = video.autoplay && video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA;
    if ((video.paused && !isStarting) || video.currentSrc.length === 0) {
      continue;
    }
    paths.push(new URL(video.currentSrc).pathname);
  }
  return paths;
}

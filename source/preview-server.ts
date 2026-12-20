import { spawn } from 'node:child_process';

export const ASTRO_PATH = 'node_modules/astro/bin/astro.mjs';
const SERVER_ATTEMPT_COUNT = 60;
const SERVER_ATTEMPT_DELAY_IN_MILLISECONDS = 500;

export async function isAddressAnswering(
  address: string,
  attemptCount = SERVER_ATTEMPT_COUNT,
  delayInMilliseconds = SERVER_ATTEMPT_DELAY_IN_MILLISECONDS,
): Promise<boolean> {
  for (let attempt = 0; attempt < attemptCount; attempt += 1) {
    const isReady = await fetch(address).then(
      (response) => response.ok,
      () => false,
    );
    if (isReady) {
      return true;
    }
    await new Promise((resolve) => {
      globalThis.setTimeout(resolve, delayInMilliseconds);
    });
  }
  return false;
}

export async function startPreviewServer(portNumber: number): Promise<PreviewServer> {
  const server = spawn(
    process.execPath,
    [ASTRO_PATH, 'preview', '--ignore-lock', '--port', String(portNumber)],
    { env: { ...process.env, ASTRO_PREVIEW_BACKGROUND: '0' }, stdio: 'ignore' },
  );
  const address = `http://localhost:${String(portNumber)}/`;
  return {
    address,
    isReady: await isAddressAnswering(address),
    stop: () => {
      server.kill();
    },
  };
}

export type PreviewServer = { address: string; isReady: boolean; stop: () => void };

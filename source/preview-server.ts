import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

export const ASTRO_PATH = 'node_modules/astro/bin/astro.mjs';
const SERVER_ATTEMPT_COUNT = 60;
const SERVER_ATTEMPT_DELAY_IN_MILLISECONDS = 500;
const VITE_PATH = 'node_modules/vite/bin/vite.js';

export async function isAddressAnswering(
  address: string,
  attemptCount = SERVER_ATTEMPT_COUNT,
  delayInMilliseconds = SERVER_ATTEMPT_DELAY_IN_MILLISECONDS,
): Promise<boolean> {
  for (let attempt = 0; attempt < attemptCount; attempt += 1) {
    if (await isAnswering(address)) {
      return true;
    }
    await delay(delayInMilliseconds);
  }
  return false;
}

async function isAnswering(address: string): Promise<boolean> {
  try {
    const response = await fetch(address);
    return response.ok;
  } catch {
    return false;
  }
}

export function previewArguments(portNumber: number, hasAstro: boolean): ReadonlyArray<string> {
  const port = String(portNumber);
  return hasAstro
    ? [ASTRO_PATH, 'preview', '--ignore-lock', '--port', port]
    : [VITE_PATH, 'preview', '--port', port, '--strictPort'];
}

export async function startPreviewServer(portNumber: number): Promise<PreviewServer> {
  const server = spawn(
    process.execPath,
    [...previewArguments(portNumber, existsSync(ASTRO_PATH))],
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

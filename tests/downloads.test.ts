import { expect, test, vi } from 'vitest';
import { downloadedFile } from '#source/downloads';
import { DownloadError } from '#source/errors/download-error';

const address = new URL('https://example.com/releases/grapes.tar.gz');

test('a download returns the bytes of the file', async () => {
  vi.stubGlobal('fetch', () => Promise.resolve(new Response('grapes')));
  const file = await downloadedFile(address);
  expect(file.toString('utf8')).toBe('grapes');
});

test('a download that the server refuses stops with its error', async () => {
  vi.stubGlobal('fetch', () =>
    Promise.resolve(new Response(null, { status: 404 })),
  );
  await expect(downloadedFile(address)).rejects.toThrow(DownloadError);
});

import { DownloadError } from '#source/errors/download-error';

export async function downloadedFile(address: URL): Promise<Buffer> {
  const response = await fetch(address);
  if (!response.ok) {
    throw new DownloadError(address.pathname.split('/').at(-1) ?? '', response.status);
  }
  return Buffer.from(await response.arrayBuffer());
}

export class DownloadError extends Error {
  constructor(name: string, statusNumber: number) {
    super(`The download of ${name} answered ${String(statusNumber)}.`);
    this.name = 'DownloadError';
  }
}

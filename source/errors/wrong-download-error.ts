export class WrongDownloadError extends Error {
  constructor(name: string) {
    super(`The download of ${name} is not the file this toolkit expects.`);
    this.name = 'WrongDownloadError';
  }
}

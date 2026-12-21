export class KeyFormatError extends Error {
  constructor(formatNumber: number) {
    super(`The toolkit reads only git-crypt keys of format ${String(formatNumber)}.`);
    this.name = 'KeyFormatError';
  }
}

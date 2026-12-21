export class PlainFileError extends Error {
  constructor() {
    super('The file does not start with the git-crypt header.');
    this.name = 'PlainFileError';
  }
}

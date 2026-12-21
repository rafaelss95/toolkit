export class KeyHeaderError extends Error {
  constructor() {
    super('The key does not start with the git-crypt key header.');
    this.name = 'KeyHeaderError';
  }
}

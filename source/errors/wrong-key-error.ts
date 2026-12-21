export class WrongKeyError extends Error {
  constructor() {
    super('The key does not open this file.');
    this.name = 'WrongKeyError';
  }
}

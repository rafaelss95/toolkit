export class IncompleteKeyError extends Error {
  constructor() {
    super('The git-crypt key has no AES key or no HMAC key.');
    this.name = 'IncompleteKeyError';
  }
}

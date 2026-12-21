export class MissingFixtureError extends Error {
  constructor(part: string) {
    super(`The fixtures have no ${part}.`);
    this.name = 'MissingFixtureError';
  }
}

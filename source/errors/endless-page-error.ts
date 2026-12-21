export class EndlessPageError extends Error {
  constructor(screenCount: number) {
    super(`The page is longer than ${String(screenCount)} screens.`);
    this.name = 'EndlessPageError';
  }
}

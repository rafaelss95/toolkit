export class StoppedPageError extends Error {
  constructor(pageLabel: string, options: ErrorOptions) {
    super(`The checks of ${pageLabel} stopped before the end.`, options);
    this.name = 'StoppedPageError';
  }
}

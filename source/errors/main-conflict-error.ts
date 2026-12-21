export class MainConflictError extends Error {
  constructor(paths: ReadonlyArray<string>) {
    super(`These files conflict with main: ${paths.join(', ')}.`);
    this.name = 'MainConflictError';
  }
}

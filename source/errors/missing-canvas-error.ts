export class MissingCanvasError extends Error {
  constructor() {
    super('The browser gave no canvas to read the color of the text.');
    this.name = 'MissingCanvasError';
  }
}

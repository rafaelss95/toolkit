export class SharedScreenshotNameError extends Error {
  constructor(name: string) {
    super(`Two pages take the screenshot name ${name}. Give each its own name.`);
    this.name = 'SharedScreenshotNameError';
  }
}

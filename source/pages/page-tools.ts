export const PAGE_TOOLS_SCRIPT = [
  'globalThis.__name ??= (value) => value;',
  `globalThis.pageTools = { isVisible: ${String(isVisible)}, lookOf: ${String(lookOf)}, nameOf: ${String(nameOf)}, pixelsOf: ${String(pixelsOf)} };`,
].join('\n');

function isVisible(element: Element): boolean {
  return element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
}

function lookOf(element: Element): string {
  return [element.tagName, ...[...element.classList].toSorted()].join('.');
}

function nameOf(element: Element): string {
  return (element.ariaLabel ?? element.textContent ?? '').replaceAll(/\s+/gu, ' ').trim();
}

async function pixelsOf(response: Response): Promise<ImageData> {
  const bitmap = await createImageBitmap(await response.blob());
  const { height, width } = bitmap;
  const context = new OffscreenCanvas(width, height).getContext('2d');
  context?.drawImage(bitmap, 0, 0);
  return context?.getImageData(0, 0, width, height) ?? new ImageData(width, height);
}

declare global {
  var pageTools: PageTools;
}

type PageTools = {
  isVisible: typeof isVisible;
  lookOf: typeof lookOf;
  nameOf: typeof nameOf;
  pixelsOf: typeof pixelsOf;
};

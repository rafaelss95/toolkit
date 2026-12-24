const VENDOR_PREFIX_PATTERN = /^-(?:moz|ms|webkit)-/u;
const axisNames = ['x', 'y'];
const borderParts = ['color', 'style', 'width'];
const cornerNames = ['bottom-left', 'bottom-right', 'top-left', 'top-right'];
const logicalCornerNames = ['end-end', 'end-start', 'start-end', 'start-start'];
const imageParts = ['outset', 'repeat', 'slice', 'source', 'width'];
const logicalSideNames = [
  'block',
  'block-end',
  'block-start',
  'inline',
  'inline-end',
  'inline-start',
];
const logicalSizeNames = ['block-size', 'inline-size'];
const sizeNames = ['height', 'width'];
const sideNames = ['bottom', 'left', 'right', 'top'];
const intrinsicSizes = namesWith('contain-intrinsic', sizeNames);
const cornerRadii = namesWith('border', cornerNames, 'radius');
const boxLonghands = [
  ['border', 'inset', 'margin', 'padding', 'scroll-margin', 'scroll-padding'].flatMap((name) =>
    sideEntries(name),
  ),
  borderParts.flatMap((part) => sideEntries('border', part)),
  sideNames.map((side) => [`border-${side}`, namesWith(`border-${side}`, borderParts)]),
  sideNames.map((side) => [`inset-${side}`, [side]]),
  logicalCornerNames.map((corner) => [`border-${corner}-radius`, cornerRadii]),
  logicalSizeNames.map((size) => [size, sizeNames]),
  namesWith('contain-intrinsic', logicalSizeNames).map((size) => [size, intrinsicSizes]),
  namesWith('max', logicalSizeNames).map((size) => [size, namesWith('max', sizeNames)]),
  namesWith('min', logicalSizeNames).map((size) => [size, namesWith('min', sizeNames)]),
] as const satisfies ReadonlyArray<ReadonlyArray<Longhands>>;
const otherLonghands = [
  [
    'animation',
    namesWith('animation', [
      'composition',
      'delay',
      'direction',
      'duration',
      'fill-mode',
      'iteration-count',
      'name',
      'play-state',
      'range',
      'timeline',
      'timing-function',
    ]),
  ],
  ['animation-range', namesWith('animation-range', ['end', 'start'])],
  [
    'background',
    namesWith('background', [
      'attachment',
      'clip',
      'color',
      'image',
      'origin',
      'position',
      'repeat',
      'size',
    ]),
  ],
  ['background-position', namesWith('background-position', axisNames)],
  ['border', namesWith('border', [...sideNames, 'image'])],
  ['border-image', namesWith('border-image', imageParts)],
  ['border-radius', cornerRadii],
  ['column-rule', namesWith('column-rule', borderParts)],
  ['columns', namesWith('column', ['count', 'height', 'width', 'wrap'])],
  ['contain-intrinsic-size', intrinsicSizes],
  ['container', namesWith('container', ['name', 'type'])],
  ['flex', namesWith('flex', ['basis', 'grow', 'shrink'])],
  ['flex-flow', namesWith('flex', ['direction', 'wrap'])],
  [
    'font',
    [
      'line-height',
      ...namesWith('font', [
        'family',
        'feature-settings',
        'kerning',
        'optical-sizing',
        'size',
        'size-adjust',
        'stretch',
        'style',
        'variant',
        'variation-settings',
        'weight',
      ]),
    ],
  ],
  ['font-synthesis', namesWith('font-synthesis', ['small-caps', 'style', 'weight'])],
  [
    'font-variant',
    namesWith('font-variant', [
      'alternates',
      'caps',
      'east-asian',
      'emoji',
      'ligatures',
      'numeric',
      'position',
    ]),
  ],
  ['gap', ['column-gap', 'row-gap']],
  ['grid', namesWith('grid', ['auto-columns', 'auto-flow', 'auto-rows', 'template'])],
  ['grid-area', namesWith('grid', ['column', 'row'])],
  ['grid-column', namesWith('grid-column', ['end', 'start'])],
  ['grid-column-gap', ['column-gap']],
  ['grid-gap', ['gap']],
  ['grid-row', namesWith('grid-row', ['end', 'start'])],
  ['grid-row-gap', ['row-gap']],
  ['grid-template', namesWith('grid-template', ['areas', 'columns', 'rows'])],
  ['list-style', namesWith('list-style', ['image', 'position', 'type'])],
  [
    'mask',
    namesWith('mask', [
      'border',
      'clip',
      'composite',
      'image',
      'mode',
      'origin',
      'position',
      'repeat',
      'size',
    ]),
  ],
  ['mask-border', namesWith('mask-border', ['mode', ...imageParts])],
  ['mask-box-image', ['mask-border']],
  ['mask-position', namesWith('mask-position', axisNames)],
  ['offset', namesWith('offset', ['anchor', 'distance', 'path', 'position', 'rotate'])],
  ['outline', namesWith('outline', borderParts)],
  ['overflow', namesWith('overflow', axisNames)],
  ['overflow-block', ['overflow']],
  ['overflow-inline', ['overflow']],
  ['overscroll-behavior', namesWith('overscroll-behavior', axisNames)],
  ['overscroll-behavior-block', ['overscroll-behavior']],
  ['overscroll-behavior-inline', ['overscroll-behavior']],
  ['page-break-after', ['break-after']],
  ['page-break-before', ['break-before']],
  ['page-break-inside', ['break-inside']],
  ['place-content', ['align-content', 'justify-content']],
  ['place-items', ['align-items', 'justify-items']],
  ['place-self', ['align-self', 'justify-self']],
  ['position-try', namesWith('position-try', ['fallbacks', 'order'])],
  ['scroll-timeline', namesWith('scroll-timeline', ['axis', 'name'])],
  ['text-box', namesWith('text-box', ['edge', 'trim'])],
  ['text-decoration', namesWith('text-decoration', ['color', 'line', 'style', 'thickness'])],
  ['text-emphasis', namesWith('text-emphasis', ['color', 'style'])],
  ['text-stroke', namesWith('text-stroke', ['color', 'width'])],
  ['text-wrap', namesWith('text-wrap', ['mode', 'style'])],
  [
    'transition',
    namesWith('transition', ['behavior', 'delay', 'duration', 'property', 'timing-function']),
  ],
  ['view-timeline', namesWith('view-timeline', ['axis', 'inset', 'name'])],
  ['white-space', ['text-wrap-mode', 'white-space-collapse']],
  ['word-wrap', ['overflow-wrap']],
] as const satisfies ReadonlyArray<Longhands>;
const longhandNames = new Map<string, ReadonlyArray<string>>(
  [boxLonghands.flat(), otherLonghands].flat(),
);

export function propertiesConflict(one: string, other: string): boolean {
  const namesOfOther = new Set(longhands(other));
  return (
    one === 'all' ||
    other === 'all' ||
    longhands(one).some((longhand) => namesOfOther.has(longhand))
  );
}

function longhands(name: string): ReadonlyArray<string> {
  const standardName = name.replace(VENDOR_PREFIX_PATTERN, '');
  const names = longhandNames.get(standardName);
  return names == null ? [standardName] : names.flatMap((longhand) => longhands(longhand));
}

function namesWith(start: string, middles: ReadonlyArray<string>, end = ''): ReadonlyArray<string> {
  return middles.map((middle) => [start, middle, end].filter((part) => part.length > 0).join('-'));
}

function sideEntries(name: string, part = ''): ReadonlyArray<Longhands> {
  const sides = namesWith(name, sideNames, part);
  const shorthandName = part.length === 0 ? name : `${name}-${part}`;
  const logicalNames = namesWith(name, logicalSideNames, part);
  return [shorthandName, ...logicalNames].map((sideName) => [sideName, sides]);
}

type Longhands = readonly [string, ReadonlyArray<string>];

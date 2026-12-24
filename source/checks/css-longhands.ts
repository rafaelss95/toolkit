const VENDOR_PREFIX_PATTERN = /^-(?:moz|ms|webkit)-/u;
const borderParts = ['color', 'style', 'width'];
const cornerNames = ['bottom-left', 'bottom-right', 'top-left', 'top-right'];
const logicalCornerNames = ['end-end', 'end-start', 'start-end', 'start-start'];
const logicalSides = [
  { axis: 'block', sides: ['bottom', 'top'] },
  { axis: 'inline', sides: ['left', 'right'] },
];
const sideNames = ['bottom', 'left', 'right', 'top'];
const cornerRadii = namesWith('border', cornerNames, 'radius');
const boxLonghands = [
  ['border', 'inset', 'margin', 'padding', 'scroll-margin', 'scroll-padding'].flatMap((name) =>
    sideEntries(name),
  ),
  borderParts.flatMap((part) => sideEntries('border', part)),
  sideNames.map((side) => [`border-${side}`, namesWith(`border-${side}`, borderParts)]),
  sideNames.map((side) => [`inset-${side}`, [side]]),
  logicalCornerNames.map((corner) => [`border-${corner}-radius`, cornerRadii]),
] as const satisfies ReadonlyArray<ReadonlyArray<Longhands>>;
const otherLonghands = [
  [
    'animation',
    namesWith('animation', [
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
  ['background-position', namesWith('background-position', ['x', 'y'])],
  ['block-size', ['height']],
  ['border', namesWith('border', [...sideNames, 'image'])],
  ['border-image', namesWith('border-image', ['outset', 'repeat', 'slice', 'source', 'width'])],
  ['border-radius', cornerRadii],
  ['column-rule', namesWith('column-rule', borderParts)],
  ['columns', namesWith('column', ['count', 'height', 'width', 'wrap'])],
  ['contain-intrinsic-size', namesWith('contain-intrinsic', ['height', 'width'])],
  ['container', namesWith('container', ['name', 'type'])],
  ['flex', namesWith('flex', ['basis', 'direction', 'grow', 'shrink', 'wrap'])],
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
  ['inline-size', ['width']],
  ['list-style', namesWith('list-style', ['image', 'position', 'type'])],
  [
    'mask',
    namesWith('mask', [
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
  ['mask-position', namesWith('mask-position', ['x', 'y'])],
  ['max-block-size', ['max-height']],
  ['max-inline-size', ['max-width']],
  ['min-block-size', ['min-height']],
  ['min-inline-size', ['min-width']],
  ['offset', namesWith('offset', ['anchor', 'distance', 'path', 'position', 'rotate'])],
  ['outline', namesWith('outline', borderParts)],
  ['overflow', namesWith('overflow', ['x', 'y'])],
  ['overflow-block', ['overflow-y']],
  ['overflow-inline', ['overflow-x']],
  ['overscroll-behavior', namesWith('overscroll-behavior', ['x', 'y'])],
  ['overscroll-behavior-block', ['overscroll-behavior-y']],
  ['overscroll-behavior-inline', ['overscroll-behavior-x']],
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
  const logicalEntries = logicalSides.flatMap(({ axis, sides }) =>
    namesWith(name, [axis, `${axis}-end`, `${axis}-start`], part).map((logicalName): Longhands => [
      logicalName,
      namesWith(name, sides, part),
    ]),
  );
  const shorthandName = part.length === 0 ? name : `${name}-${part}`;
  return [[shorthandName, namesWith(name, sideNames, part)], ...logicalEntries];
}

type Longhands = readonly [string, ReadonlyArray<string>];

import { expect, test } from 'vitest';
import { componentPropProblems } from '#source/checks/component-prop-rules';

function props(fields: ReadonlyArray<string>): string {
  return ['---', 'type Props = {', ...fields, '};', '---', '<div />'].join('\n');
}

function propsReader(typeLine: string, read = '{ size } = Astro.props'): string {
  return ['---', typeLine, `const ${read};`, '---', '<div>{size}</div>'].join('\n');
}

test('a component takes props that name the choice instead of a class', () => {
  const button = [
    '---',
    'type Props = {',
    '  class?: string;',
    '  label: string;',
    '};',
    '---',
    '<a class="button">{Astro.props.label}</a>',
    '',
  ].join('\n');
  expect(componentPropProblems('Button.astro', button)).toStrictEqual([
    'Button.astro accepts a class prop, take a prop that names the choice instead',
  ]);
  const page = [
    '---',
    'import Button from "#components/Button.astro";',
    '---',
    '<div class="hero">',
    '  <Button class="wide" label="Buy" />',
    '  <Button',
    '    class:list={["wide"]}',
    '    label="Buy"',
    '  />',
    '  <Button isWide label="Buy" />',
    '  <Image alt="" class="photo" src={photo} />',
    '</div>',
    '',
  ].join('\n');
  expect(componentPropProblems('Hero.astro', page)).toStrictEqual([
    'Hero.astro passes a class to Button, give it a prop instead',
    'Hero.astro passes a class to Button, give it a prop instead',
  ]);
  expect(componentPropProblems('button.ts', button)).toStrictEqual([]);
});

test('a dynamic HTML tag chosen between two elements takes a class like any element', () => {
  const text = [
    '---',
    "const Element = href == null ? 'button' : 'a';",
    '---',
    '<Element class:list={["button"]}>x</Element>',
  ].join('\n');
  expect(componentPropProblems('src/components/Button.astro', text)).toStrictEqual([]);
});

test('tags picked by a tags function take a class like any HTML element', () => {
  const text = [
    '---',
    'const {',
    '  block: DetailsTag,',
    '  card: CardTag,',
    '} = paperCardTags(element);',
    '---',
    '<CardTag class:list={["card"]}><DetailsTag class="details" /></CardTag>',
    '<Panel class="panel" />',
  ].join('\n');
  expect(componentPropProblems('src/components/Card.astro', text)).toStrictEqual([
    'src/components/Card.astro passes a class to Panel, give it a prop instead',
  ]);
});

test('a component keeps at most one boolean prop and picks its look with enums', () => {
  expect(
    componentPropProblems(
      'src/components/Card.astro',
      props(['  isOpen?: boolean;', '  size: Size;']),
    ),
  ).toStrictEqual([]);
  expect(
    componentPropProblems(
      'src/components/Card.astro',
      props(['  isCompact?: boolean;', '  isNested?: boolean;']),
    ),
  ).toStrictEqual([
    'src/components/Card.astro takes 2 boolean props, pick the look with an enum and keep at most one boolean for a state',
  ]);
});

test('the type of the props has no other name than Props', () => {
  for (const typeLine of [
    'type Properties = { size: Size };',
    "import type { Props as IconProps } from '#source/props/icons';",
  ]) {
    expect(componentPropProblems('src/components/Card.astro', propsReader(typeLine))).toStrictEqual(
      [
        'src/components/Card.astro reads Astro.props without a type named Props, the only name that Astro checks',
      ],
    );
  }
});

test('a component without a type for the props it reads is a problem', () => {
  expect(
    componentPropProblems('src/components/Card.astro', '<div>{Astro.props.size}</div>'),
  ).toStrictEqual([
    'src/components/Card.astro reads Astro.props without a type named Props, the only name that Astro checks',
  ]);
  expect(componentPropProblems('src/components/Card.astro', '<div />')).toStrictEqual([]);
});

test('the type Props is declared in the component or imported', () => {
  for (const typeLine of [
    'interface Props { size: Size }',
    'type Props = { size: Size };',
    'type Props = IconProps;',
    "import type { Props } from '#source/props/card';",
    "import type { IconProps as Props, IconSize } from '#source/props/icons';",
  ]) {
    expect(componentPropProblems('src/components/Card.astro', propsReader(typeLine))).toStrictEqual(
      [],
    );
  }
});

test('a component reads its props without a cast', () => {
  const typeLine = 'type Props = { size?: string };';
  expect(
    componentPropProblems(
      'src/components/Card.astro',
      propsReader(typeLine, '{ size } = Astro.props as Props'),
    ),
  ).toStrictEqual([
    'src/components/Card.astro casts Astro.props, name its type Props and drop the as',
  ]);
  expect(
    componentPropProblems(
      'src/components/Card.astro',
      propsReader(typeLine, 'size = Astro.props.size as Size'),
    ),
  ).toStrictEqual([]);
});

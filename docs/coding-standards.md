# Coding standards

These rules apply to every project that uses the toolkit. They are the rules no tool checks, so a reviewer looks for them by hand. The rules that tools enforce are linked under [Automatic rules](#automatic-rules).

## Language

Write code, file names, test titles, docs, commits, and logs in American English.

Text shown to people lives in the copy file, `source/copy.ts` unless `toolkit.config.json` names another, and is written in the language of the site. Route files in `src/pages` and the URLs they publish may use that language too. A dynamic segment such as `[slug]` is a name in code, so it stays in English, like everything else.

Do not abbreviate names. Write `configuration`, not `config`. The allowed abbreviations are `alt`, `css`, `faq`, `href`, `html`, `id`, `json`, `og`, `src`, and `url`.

Do not use an em dash in prose. Do not use a semicolon in prose. Do not use bold or capitals for emphasis in the middle of a sentence. Use a period or a comma and start a new sentence when you need a break.

## Copy

`source/copy.ts` exports `copy`, and visible text lives in `copy.text` under English keys. A script reads `copy.text` instead of writing literal text.

A text that needs a value is a function exported by the copy file that takes the value as a typed parameter, such as `itemCountText(itemCount)`.

The noun and every word that agrees with a count match it, and the caller never chooses between the singular and the plural. A function whose count can be zero returns its own sentence for zero, so the empty case reads as a sentence and not as a number.

The caller passes a number in a text, such as an age, a number of days, a weight, or a date, from the module that owns it, so the same number never drifts between two texts or between a text and the code.

An icon is an SVG component. An icon beside a text is one shared component that carries `data-part="text-with-icon"`, with the text as its last element, so `toolkit pages` can measure that the icon ends on the line of the text.

## TypeScript

Use an `enum` for a fixed set of values.

A parameter is `ReadonlyArray<T>` unless the function changes it.

Fuse a chain of array methods into one pass when the intermediate array is thrown away. Use a `for` loop with `push` when the fused callback would be hard to read.

Name things in full. A collection is plural. A number ends in `Count` or `Number`. A name is positive. Invert the condition instead of using a negative name. A boolean starts with `is`, `has`, `can`, or `should`. A comparator takes `(one, other)`, including one declared as its own function.

A numeric constant is named for what it measures. A duration names its time unit, such as `IN_MILLISECONDS` or `IN_SECONDS`. A size names its unit, such as `IN_REM`, `IN_PIXELS`, or `IN_PERCENT`. Two concepts that share a value still get two constants.

A function returns `null` for an absent value.

## Markup

Sort the props passed to a component alphabetically.

A script finds an element through its `data-part` with `querySelector`.

Represent interactive state with data attributes, such as `data-open` or `data-tone`, not with a class.

A section that the navigation links to uses the navigation label as its eyebrow, through the same copy key, and its `id` is that label written as a lowercase slug without accents or a leading article. The menu item, the section title, and the address always say the same thing.

A disabled control uses `cursor: not-allowed`. A disabled `input`, `select`, or `textarea` explains why through `aria-describedby`.

## Components

A component takes props that name the choice, such as `width={ButtonWidth.FULL}`, and sets its own classes from them.

It maps each enum member to its class by name, as in `const widthClasses = { [ButtonWidth.FULL]: 'button-width-full' } satisfies Record<ButtonWidth, string>`, so a search for the class finds where it is set and a new member fails the type check until it has a class. A member that keeps the base look maps to `null`, so the page carries no class without a style.

A prop that picks a look is an enum, so two choices can never contradict each other. `variant` picks the whole look, and a prop that picks one part of it takes the name of that part: `shape`, `size`, `tone`, or `width`. A member says how the component looks, such as `LARGE` or `ON_DARK`, and never where it appears.

A boolean prop only turns a state on or off, such as `isOpen`. A parent that needs to place a component wraps it in its own element. The Astro `Image` component is the exception, because it renders a single `img`.

Repeated UI has one component, and a page or section uses it instead of styling its own copy. A button or a link that shows only an icon is one of them, so it always has a tooltip and the same hover and press as the others.

A primary button comes after the secondary one: on the right when they sit side by side, and below when they stack on a phone. The markup keeps that order, so the order a screen reader and the Tab key follow is the order the eye sees.

A component keeps its own rules in its `<style>` block and imports its own behavior from `src/scripts` in a `<script>` block. Each script handles one feature. An element made at runtime is cloned from a `<template>` in the component, so the scoped styles reach it.

## Style sheets

`user-select` carries `-webkit-user-select` beside it for Safari.

A global style sheet in `src/styles` holds one concern. A global rule that would override a rule in another sheet belongs in that sheet instead.

A global class never sets a property that a component sets on the same element. `scopedStyleStrategy: 'where'` gives a global class and a scoped class the same weight, so the CSS order would pick the winner, and that order changes when scripts or components change. So `.tooltip` leaves `position` to the element that carries it.

A color or another value that changes with the theme is a token with its light value under `[data-theme="light"]` and its dark value under `[data-theme="dark"]`, on the element that carries the theme. A token that is the same in both themes sits on that element without the attribute. Components use the token and do not add a dark theme rule.

Name a token by its role or by the color it holds, as in `--background`, `--text-soft`, or `--accent-ink`. Do not prefix tokens with the project name. Delete a token nothing reads.

Where the space changes between siblings, group them in a wrapper with its own `gap`. An optical nudge uses `translate` or padding, and an overlap uses relative positioning.

A spacing token is named by its size in pixels, such as `--space-8: 0.5rem` and `--space-16: 1rem`. An offset that is not a space between things, such as the room a badge takes beside a title, gets a named custom property.

A radius token is named by its size in pixels, such as `--radius-8` or `--radius-16`, and a named token such as `--radius-pill` rounds the ends of a pill. The fallback of a `var()` that reads a radius is a radius token, not a length. An inner radius that follows a frame is geometry, written with `calc()` from the outer radius and the padding of the frame.

A duration token is named by its time in milliseconds, such as `--duration-150` or `--duration-400`. Decorative motion that does not answer the visitor, such as a floating card or falling particles, keeps its time in a named custom property of its component, such as `--float-duration`.

A font size token is named by its size in pixels, such as `--font-size-14: 0.875rem` and `--font-size-24: 1.5rem`. Text that follows the size of its box, such as a badge, sits in a size container and uses `cqw`.

Layers take one token for each thing they lift, named after it, such as `--layer-header` or `--layer-tooltip`, so a `z-index` says what sits above what. A shared token such as `--layer-raised` lifts an element over its siblings. Two layers that share a number still get two tokens.

A letter spacing token is named by how tight or wide it is, such as `--letter-spacing-tight` or `--letter-spacing-wide`, and is in `em`, so the spacing follows the font size.

A line height token is unitless and named by how tight or loose it is, such as `--line-height-tight`, `--line-height-normal`, or `--line-height-loose`.

Define breakpoints with `@custom-media` in one style sheet. The override check reads those definitions, so it knows which breakpoints exclude each other. Pair a breakpoint that starts at a width with one that ends there, so two queries split the widths into bands that never overlap.

Choose animation behavior by interaction.

Hover motion lives in shared classes of one style sheet, so every card moves the same way. A surface inside a card moves with its card and does not move on its own.

Buttons, links, tabs, and thumbnails are controls, not cards. They keep their own hover color and press.

The motion runs only where `hover: hover` matches.

Give `:hover` a `(hover: none)` fallback, because a tap leaves touch screens in the hover state.

A component that follows the state of an element outside it reads an inherited custom property that the state sets, as a child reads `--panel-opacity` that its parent sets from `[data-open]`. A parent that needs another look of a component gives it a prop.

Cards placed side by side line up, so let the shorter card stretch and center its content instead of leaving a gap. A decorative card that floats out of line on purpose sits inside an `aria-hidden` element.

## Files

Name files and folders in English, except the Portuguese route files in `src/pages`.

A style sheet or a doc stays under 1000 lines.

Pick the image format by what the image is:

- SVG for icons, the logo and the favicon, since they are drawn shapes that stay sharp at any size. Icons are Astro components, not files.
- WebP for page art and thumbnails, made by the Astro `Image` component or `getImage` at the size the page shows them.
- JPEG for photos kept as sources in `src/assets`, which Astro serves as WebP, and for the share image in `public`, since some apps that build link previews do not read WebP.
- PNG only where every pixel color must stay exact, such as a map whose colors a script reads, which a lossy format would blur.

## Tests

Vitest files end in `.test.ts`, and each one tests one module. An enum that only lists its members needs no test of its own.

Browser tests end in `.spec.ts`, one file per feature, named after the script in `src/scripts` it exercises where there is one, as in `tests/browser/faq.spec.ts`. They use `getByRole`, `getByLabel`, and `getByText`. Drive the page with clicks, keys, dragging, and hover.

## Verification

Run the project check, which includes `toolkit check`, before handing off a change. When the page changes, also build it and run the browser tests, and update the screenshots only for an intended visual change. For a reported UI regression, add a browser test that reproduces the behavior.

After changing visible layout or interaction, inspect the affected page in a browser at the relevant viewport and theme. Check both themes when the changed styles are shared. Review the browser console and the final diff. If a browser check cannot run, report the blocker and do not claim visual verification.

## Dependencies and commits

Commit the lockfile.

Pull requests are squash merged, and the squash commit takes the pull request title. Commits inside a branch can say anything.

A pull request that changes the interface shows it in its description with screenshots or a video, before and after, on the phone and on the desktop. A video shows motion, a tap, or a flow across screens.

## Automatic rules

Tools enforce every other rule. These files hold them.

<!-- sort:automatic-rules -->

- [`.oxfmtrc.json`](../.oxfmtrc.json) and [`.prettierrc.json`](../.prettierrc.json) format scripts and Astro files and sort imports
- [`.oxlintrc.json`](../.oxlintrc.json) lints scripts, with magic numbers, nesting, file length, parameters, and sorted keys, and [lint-exceptions.md](lint-exceptions.md) says why a rule is off
- [`.stylelintrc.json`](../.stylelintrc.json) lints style sheets and `<style>` blocks, and [`source/stylelint/plugins.ts`](../source/stylelint/plugins.ts) adds the rules for tokens, order, margins, motion, presses, and overrides
- [`configs/jscpd.json`](../configs/jscpd.json) sets the size of a duplicated block that `toolkit duplicates` fails on
- [`docs/testing.md`](testing.md) lists every check and the rule it enforces
- [`source/checks`](../source/checks) holds the checks for names, copy, markup, styles, files, sorting, tests, and commits
- [`source/pages`](../source/pages) holds the checks that `toolkit pages` runs on the built site, for accessibility, contrast, alignment, text size, motion, and the weight of a page

<!-- /sort:automatic-rules -->

# Lint exceptions

`.oxlintrc.json` is plain JSON without comments. Every rule set to `off` has a row in this table, and every row names a rule that is `off`. `toolkit source` fails when the two drift apart.

A rule turned off inside an `overrides` entry needs a row too, and its reason names the files the override covers.

Remove the row in the same change that turns the rule back on.

<!-- sort:lint-exceptions -->

| Rule                                         | Reason                                                                                                                                                                                              |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id-denylist`                                | Stylelint names its option `config`, so `source/stylelint/lint.ts` may write that key.                                                                                                              |
| `import/exports-last`                        | A named export stays next to the function it publishes.                                                                                                                                             |
| `import/group-exports`                       | Each function keeps its own named export.                                                                                                                                                           |
| `import/max-dependencies`                    | The source rule runner imports every check module.                                                                                                                                                  |
| `import/no-named-export`                     | The project uses named exports.                                                                                                                                                                     |
| `import/prefer-default-export`               | The project uses named exports.                                                                                                                                                                     |
| `jest/max-expects`                           | Vitest is the runner and the expects already in a test are its assertions.                                                                                                                          |
| `jest/no-hooks`                              | Vitest is the runner and a shared helper cleans temporary folders in a hook.                                                                                                                        |
| `jest/padding-around-all`                    | A blank line inside a test body is not allowed.                                                                                                                                                     |
| `jest/padding-around-expect-groups`          | A blank line inside a test body is not allowed.                                                                                                                                                     |
| `jest/prefer-ending-with-an-expect`          | Vitest is the runner and a test may end by restoring a spy.                                                                                                                                         |
| `jest/prefer-expect-assertions`              | Vitest is the runner and the expects already in a test are its assertions.                                                                                                                          |
| `jest/prefer-strict-equal`                   | The matcher is the one that describes the value the test cares about.                                                                                                                               |
| `jest/require-hook`                          | Browser code in `src` and a command in `scripts` run at module top level. Tests keep the rule.                                                                                                      |
| `jest/require-top-level-describe`            | A test file does not wrap every case in describe.                                                                                                                                                   |
| `max-statements`                             | `max-depth`, `max-lines`, and `max-lines-per-function` already bound a function.                                                                                                                    |
| `no-await-in-loop`                           | One step waits for the one before it, such as a write before the next read or a click before the next picture.                                                                                      |
| `no-continue`                                | An early `continue` keeps a loop body flat instead of wrapping it in an `if`.                                                                                                                       |
| `no-ternary`                                 | A short choice stays a ternary and `no-nested-ternary` stops nesting.                                                                                                                               |
| `one-var`                                    | Each binding stays its own declaration.                                                                                                                                                             |
| `prefer-named-capture-group`                 | A match is read with array destructuring.                                                                                                                                                           |
| `promise/avoid-new`                          | A page script waits for a frame, a timer, or an event through a promise of its own, since the browser has no promise form of `addEventListener`, `requestAnimationFrame`, or `setTimeout`.          |
| `promise/prefer-await-to-then`               | It refuses the `catch` that ends a promise nobody waits for. `source/checks/promise-rules.ts` refuses `then`, `finally`, and a `catch` on a promise the code waits for.                             |
| `react/react-in-jsx-scope`                   | The JSX runtime of React brings React into scope in every `.tsx` file.                                                                                                                              |
| `sort-imports`                               | Oxfmt sorts imports.                                                                                                                                                                                |
| `typescript/consistent-return`               | TypeScript already fails a function with a declared return type when a path ends without a return, and it knows that a `switch` over every member of an enum is complete, which this rule does not. |
| `typescript/prefer-readonly-parameter-types` | Syntax nodes from TypeScript, PostCSS, and the Astro compiler are mutable classes and cannot be deeply readonly. A list parameter still takes `ReadonlyArray<T>`.                                   |
| `unicorn/no-null`                            | An absent value is `null`.                                                                                                                                                                          |
| `vitest/consistent-test-filename`            | Vitest files end in `.test.ts` and Playwright files end in `.spec.ts`.                                                                                                                              |
| `vitest/max-expects`                         | The expects already in a test are its assertions.                                                                                                                                                   |
| `vitest/no-hooks`                            | A shared helper cleans temporary folders in a hook.                                                                                                                                                 |
| `vitest/no-importing-vitest-globals`         | Tests import `test` and `expect` from `vitest`.                                                                                                                                                     |
| `vitest/padding-around-all`                  | A blank line inside a test body is not allowed.                                                                                                                                                     |
| `vitest/padding-around-expect-groups`        | A blank line inside a test body is not allowed.                                                                                                                                                     |
| `vitest/prefer-called-times`                 | It asks for `toHaveBeenCalledTimes(1)`, while `vitest/prefer-called-once` asks for `toHaveBeenCalledOnce()` for the same check.                                                                     |
| `vitest/prefer-expect-assertions`            | The expects already in a test are its assertions.                                                                                                                                                   |
| `vitest/prefer-strict-equal`                 | The matcher is the one that describes the value the test cares about.                                                                                                                               |
| `vitest/prefer-to-be-falsy`                  | A boolean is compared with `toBe(false)` so the exact value is checked.                                                                                                                             |
| `vitest/prefer-to-be-truthy`                 | A boolean is compared with `toBe(true)` so the exact value is checked.                                                                                                                              |
| `vitest/require-hook`                        | Browser code in `src` and a command in `scripts` run at module top level. Tests keep the rule.                                                                                                      |
| `vitest/require-top-level-describe`          | A test file does not wrap every case in describe.                                                                                                                                                   |

<!-- /sort:lint-exceptions -->

## Stylelint

`.stylelintrc.json` turns off or narrows these rules from the standard configuration.

<!-- sort:stylelint-exceptions -->

- `declaration-no-important` is off for `src/styles/reset.css`, where `[hidden]` must win over any display a class sets.
- `no-descending-specificity` is off, because rules are alphabetical and `toolkit/unique-declaration` already keeps two rules from setting the same property on one element.
- `plugin/use-baseline` holds style sheets to features that are Baseline widely available and allows `@custom-media`, which the build compiles away, and `::selection`, `:fullscreen`, `overscroll-behavior`, `scrollbar-width`, and `user-select: none`, which a browser without them skips while the page keeps working.
- `property-no-vendor-prefix` allows `-webkit-text-size-adjust` and `-webkit-user-select`, which Safari still needs.
- `selector-no-qualifying-type` allows a type with an attribute, as in `a[href]`.
- `value-keyword-case` skips the font stack tokens, whose family names keep their capitals.

<!-- /sort:stylelint-exceptions -->

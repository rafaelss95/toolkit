# Toolkit

Shared lint rules, formatters, and source checks for every project of rafaelss95. A project installs the package from GitHub, extends the shared configurations, and runs the `toolkit` command.

## Install

```sh
pnpm add --save-dev --save-exact github:rafaelss95/toolkit#<commit>
```

npm works the same way: `npm install --save-dev --save-exact github:rafaelss95/toolkit#<commit>`. The whole commit pins the package, as `toolkit source` asks of every dependency.

## Configure

- `.oxlintrc.json`: `{ "extends": ["./node_modules/@rafaelss95/toolkit/.oxlintrc.json"] }`
- `.stylelintrc.json`: `{ "extends": ["@rafaelss95/toolkit/stylelint.json"] }`
- `tsconfig.json`: `{ "extends": "@rafaelss95/toolkit/tsconfig.json" }`
- `package.json`: a script that runs `toolkit check`, and `"prepare": "toolkit hooks"` for the commit hooks
- `.node-version`: the version of Node the CI installs, such as `22.23.5`
- `.github/pull_request_template.md`: a copy of `node_modules/@rafaelss95/toolkit/templates/pull_request_template.md`, which a project with an interface needs
- `toolkit.config.json`, optional, changes the defaults of the project rules:

```json
{
  "browserStorageFile": "src/scripts/browser-storage.ts",
  "copyFile": "source/copy.ts",
  "copyObjects": ["copy"],
  "hexColorIgnoredFolders": [],
  "pages": [
    {
      "kilobyteBudgets": { "image": 400, "script": 100, "total": 600 },
      "maximumRequestCount": 40,
      "outsideOrigins": [],
      "path": "/"
    }
  ]
}
```

## Continuous integration

Copy `node_modules/@rafaelss95/toolkit/templates/ci.yml` to `.github/workflows/ci.yml`. It calls one reusable workflow that runs everything the toolkit checks, with npm or pnpm, whichever lockfile the project has:

<!-- sorted -->

- `browser` runs the Playwright tests of the project, one job for each name in `playwright-projects`, after the ones that changed ran three times each
- `check` runs `toolkit check` and the `test` script
- `pull-request-title` checks that the title is a Conventional Commit
- `secrets` scans the Git history with gitleaks
- `site`, with `has-site: true`, builds the site and runs `toolkit built-assets`, `toolkit lighthouse`, and `toolkit pages`
- `tool-attribution` removes the lines that credit a coding tool from the description, and fails when a commit has one

<!-- end sorted -->

What the jobs need from the project:

<!-- sorted -->

- `@astrojs/check`, in an Astro project, for `check`
- `@playwright/test`, for `browser` and `site`
- `lighthouse`, for `site`
- `.node-version`, for every job

<!-- end sorted -->

A command that misses one of these packages says which one to install. A project without a site leaves `has-site` out, and one without browser tests leaves `playwright-projects` out.

A job of the project itself goes in the same file and in the list of `all-checks`, the only check a branch rule has to ask for.

## Commands

<!-- sorted -->

- `toolkit asset-usage` fails on a file in `public` or `src/assets` that the site does not use
- `toolkit built-assets` fails on an image that no built page shows
- `toolkit check` runs types, lint, styles, format with `--check`, sorted, line-endings, source, duplicates, dead-code, and asset-usage
- `toolkit commit-message <file>` removes the lines that credit a coding tool from a commit message, for a `commit-msg` hook
- `toolkit commit-title` checks that `COMMIT_TITLE` is a Conventional Commit
- `toolkit dead-code` runs knip, which finds unused files, exports, and dependencies
- `toolkit duplicates` runs jscpd, which finds duplicated code, with the project `.jscpd.json` when there is one
- `toolkit format` formats with oxfmt, the Astro formatter, and the blank line rule, with the shared options when the project has no `.oxfmtrc.json` or Prettier configuration, and `--check` only reports
- `toolkit hooks` writes the Git hooks: `commit-msg` removes the lines that credit a coding tool, and `pre-commit` runs `toolkit check`. A hook the project already has stays, and CI gets none
- `toolkit lighthouse` runs Lighthouse on the built site
- `toolkit line-endings` checks that text files use LF and end with a newline
- `toolkit lint` runs oxlint with type information
- `toolkit merge`, in CI, squash merges the oldest pull request that is ready
- `toolkit new-tests`, in CI, runs the Playwright tests that changed since `origin/main` three times each, so a test that passes only sometimes fails before the merge
- `toolkit pages` opens the built site in Chromium and in the engine of Safari and checks how each page in `toolkit.config.json` looks and moves
- `toolkit pull-request`, in CI, removes those lines from the pull request description and fails while a commit still carries them
- `toolkit secrets`, in CI, scans the Git history with gitleaks
- `toolkit sorted` checks the sorted lists
- `toolkit source` runs the source rules
- `toolkit styles` runs Stylelint with the project plugins
- `toolkit types` runs the TypeScript compiler, and `astro check` in an Astro project

<!-- end sorted -->

## Page checks

`toolkit pages` runs after the build of an Astro project, on every page listed under `pages` in `toolkit.config.json`. The project installs `@playwright/test` and its browsers, with `playwright install chromium webkit`. It takes about two and a half minutes for each page.

The first run of a page without a budget prints the requests and the kilobytes of its first load, ready to copy into the configuration. [docs/testing.md](docs/testing.md#page-checks) says what each check looks for.

## Counted text

A text with a count picks the singular or the plural by itself:

```ts
import { countedText, countForm } from '@rafaelss95/toolkit/counted-text';

countedText(1, 'uva', 'uvas'); // 1 uva
countedText(1500, 'uva', 'uvas'); // 1.500 uvas
countForm(2, 'madura', 'maduras'); // maduras
```

The number is written the way Brazilian Portuguese does, unless a fourth argument names another language.

## Tool attribution

Coding tools sign their work: `Co-authored-by: Claude …`, `🤖 Generated with …`, `Claude-Session: …`, and the like. With squash merges, the pull request description becomes the commit on `main`, and GitHub adds the co-authors of the squashed commits. The toolkit keeps those lines out of the history in two places:

- A `commit-msg` hook, which `toolkit hooks` writes, removes them as the commit is written. With [Husky](https://typicode.github.io/husky/), its own hook runs `toolkit commit-message "$1"`.
- The `tool-attribution` job of the CI above removes them from the pull request description and fails while a commit of the pull request still has one. A project with a CI of its own can call that workflow alone:

```yaml
jobs:
  tool-attribution:
    if: github.event_name == 'pull_request'
    permissions:
      contents: read
      pull-requests: write
    uses: rafaelss95/toolkit/.github/workflows/tool-attribution.yml@main
```

Co-authors who are people, `Signed-off-by`, and issue references such as `Closes #12` stay.

Two lines can still reach `main` when a person presses the merge button, so check the message in that box:

- The workflow runs when a commit arrives, so a line that comes back with a later edit of the description stays until the next commit
- GitHub adds `Co-authored-by` for every author of the squashed commits, also when the author is a tool

The automatic merge below writes the message itself and has neither problem.

## Automatic merge

It is off until a project adds a workflow that calls it:

```yaml
name: Merge pull requests

on:
  schedule:
    - cron: 37 * * * *
  workflow_dispatch:
  workflow_run:
    types:
      - completed
    workflows:
      - CI

jobs:
  merge:
    if: github.event_name != 'workflow_dispatch' || github.ref == 'refs/heads/main'
    permissions:
      actions: read
      checks: read
      contents: read
      pull-requests: read
      statuses: read
    uses: rafaelss95/toolkit/.github/workflows/merge-pull-requests.yml@main
    with:
      required-workflows: CI
    secrets:
      merge-token: ${{ secrets.MERGE_TOKEN }}
```

- `merge-token` is a fine-grained token of the repository owner that can write contents and pull requests. Without it the workflow only lists what is ready. The token of the workflow does not work, because its push to `main` starts no other workflow
- `required-workflows` lists, with commas, the workflows that must have passed on the current commit of `main`
- The CI of the project needs a job named `all-checks` that waits for every other job

[docs/testing.md](docs/testing.md#automatic-merge) lists what makes a pull request ready. The commit keeps the title and the description, without the lines that credit a tool and without the summary of a review bot. To hold a pull request, convert it to a draft.

## Secrets

The CI above scans the Git history with gitleaks. A project with a CI of its own can call that workflow alone:

```yaml
jobs:
  secrets:
    uses: rafaelss95/toolkit/.github/workflows/secrets.yml@main
```

## Rules

[docs/coding-standards.md](docs/coding-standards.md) lists the rules, and [docs/testing.md](docs/testing.md) lists the checks.

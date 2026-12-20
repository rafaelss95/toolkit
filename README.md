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
- `package.json`: a script that runs `toolkit check`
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

## Commands

<!-- sorted -->

- `toolkit asset-usage` fails on a file in `public` or `src/assets` that the site does not use
- `toolkit built-assets` fails on an image that no built page shows
- `toolkit check` runs lint, styles, format with `--check`, sorted, line-endings, source, duplicates, dead-code, and asset-usage
- `toolkit commit-message <file>` removes the lines that credit a coding tool from a commit message, for a `commit-msg` hook
- `toolkit commit-title` checks that `COMMIT_TITLE` is a Conventional Commit
- `toolkit dead-code` runs knip, which finds unused files, exports, and dependencies
- `toolkit duplicates` runs jscpd, which finds duplicated code, with the project `.jscpd.json` when there is one
- `toolkit format` formats with oxfmt, the Astro formatter, and the blank line rule, with the shared options when the project has no `.oxfmtrc.json` or Prettier configuration, and `--check` only reports
- `toolkit lighthouse` runs Lighthouse on the built site
- `toolkit line-endings` checks that text files use LF and end with a newline
- `toolkit lint` runs oxlint with type information
- `toolkit merge`, in CI, squash merges the oldest pull request that is ready
- `toolkit pages` opens the built site in Chromium and checks how each page in `toolkit.config.json` looks and moves
- `toolkit pull-request`, in CI, removes those lines from the pull request description and fails while a commit still carries them
- `toolkit secrets`, in CI, scans the Git history with gitleaks
- `toolkit sorted` checks the sorted lists
- `toolkit source` runs the source rules
- `toolkit styles` runs Stylelint with the project plugins

<!-- end sorted -->

## Page checks

`toolkit pages` runs after the build of an Astro project, on every page listed under `pages` in `toolkit.config.json`. The project installs `@playwright/test`, and CI runs `playwright install --with-deps chromium` before it.

The first run of a page without a budget prints the requests and the kilobytes of its first load, ready to copy into the configuration. [docs/testing.md](docs/testing.md#page-checks) says what each check looks for.

## Tool attribution

Coding tools sign their work: `Co-authored-by: Claude …`, `🤖 Generated with …`, `Claude-Session: …`, and the like. With squash merges, the pull request description becomes the commit on `main`, and GitHub adds the co-authors of the squashed commits. The toolkit keeps those lines out of the history in two places:

- A `commit-msg` hook removes them as the commit is written. With [Husky](https://typicode.github.io/husky/) or a plain `.githooks/commit-msg` file, the hook runs `toolkit commit-message "$1"`.
- The reusable workflow removes them from the pull request description and fails while a commit of the pull request still has one:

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

A project scans its Git history with gitleaks through the reusable workflow:

```yaml
jobs:
  secrets:
    uses: rafaelss95/toolkit/.github/workflows/secrets.yml@main
```

## Rules

[docs/coding-standards.md](docs/coding-standards.md) lists the rules, and [docs/testing.md](docs/testing.md) lists the checks.

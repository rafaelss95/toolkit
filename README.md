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
  "hexColorIgnoredFolders": []
}
```

## Commands

<!-- sorted -->

- `toolkit asset-usage` fails on a file in `public` or `src/assets` that the site does not use
- `toolkit built-assets` fails on an image that no built page shows
- `toolkit check` runs lint, styles, format with `--check`, sorted, line-endings, source, duplicates, and dead-code
- `toolkit commit-message <file>` removes the lines that credit a coding tool from a commit message, for a `commit-msg` hook
- `toolkit commit-title` checks that `COMMIT_TITLE` is a Conventional Commit
- `toolkit dead-code` runs knip, which finds unused files, exports, and dependencies
- `toolkit duplicates` runs jscpd, which finds duplicated code, with the project `.jscpd.json` when there is one
- `toolkit format` formats with oxfmt, the Astro formatter, and the blank line rule, with the shared options when the project has no `.oxfmtrc.json` or Prettier configuration, and `--check` only reports
- `toolkit lighthouse` runs Lighthouse on the built site
- `toolkit line-endings` checks that text files use LF and end with a newline
- `toolkit lint` runs oxlint with type information
- `toolkit pull-request`, in CI, removes those lines from the pull request description and fails while a commit still carries them
- `toolkit secrets`, in CI, scans the Git history with gitleaks
- `toolkit sorted` checks the sorted lists
- `toolkit source` runs the source rules
- `toolkit styles` runs Stylelint with the project plugins

<!-- end sorted -->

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

## Secrets

A project scans its Git history with gitleaks through the reusable workflow:

```yaml
jobs:
  secrets:
    uses: rafaelss95/toolkit/.github/workflows/secrets.yml@main
```

## Rules

[docs/coding-standards.md](docs/coding-standards.md) lists the rules, and [docs/testing.md](docs/testing.md) lists the checks.

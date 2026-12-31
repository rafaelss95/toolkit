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
  "builtSizeLimits": [],
  "centeredIcons": null,
  "copyFile": "source/copy.ts",
  "copyFolders": [],
  "copyObjects": ["copy"],
  "delivery": null,
  "generatedFiles": [],
  "hexColorIgnoredFolders": [],
  "isHiddenFromSearch": false,
  "liveSite": null,
  "pages": [
    {
      "kilobyteBudgets": { "image": 400, "script": 100, "total": 600 },
      "maximumRequestCount": 40,
      "name": "home",
      "outsideOrigins": [],
      "path": "/"
    }
  ],
  "previewArguments": [],
  "publicKeyFiles": [],
  "reexportPaths": [],
  "screenshotTime": "2026-01-15T12:00:00Z",
  "skippedPageChecks": {},
  "styleFolders": ["src"]
}
```

[Generated files](#generated-files), [Live site](#live-site), and [Encrypted files](#encrypted-files) say what goes in `delivery`, `generatedFiles`, and `liveSite`.

`builtSizeLimits` gives `toolkit built-assets` the largest size of a part of the build, in kilobytes compressed with gzip. `files` names the files by their path in `dist`, or in `dist/client` when the build puts the site there, with `*` for the part of a name that changes, and `page` adds every script that a page there loads. A limit that finds no file fails, so a new file name never leaves the limit empty. It needs no browser, and the budgets of `pages` measure the first load in one:

```json
{
  "builtSizeLimits": [
    { "kilobytes": 125, "name": "The script of the first screen", "page": "index.html" },
    { "files": ["assets/main-*.css"], "kilobytes": 40, "name": "The style of the page" }
  ]
}
```

`centeredIcons` is for a project where one shared rule centers each icon with the text beside it, as in `{ "classes": ["lock"], "marks": ["lockMarkup()"] }`. An icon is an `svg`, a component that ends in `Icon`, or a constant that ends in `_ICON`, and `classes` and `marks` name the other ones, by their class in a style and by their text in the markup. Both can be empty. Leave it out where an icon ends on the line of the text, as in `data-part="text-with-icon"`.

`copyFolders` names the folders that hold texts of the page besides the copy file, such as the labels of the enums and the sentences a screen builds from its values. Every file there follows the rules of the copy.

`isHiddenFromSearch` is for a private site on Cloudflare. After the build, `toolkit built-assets` fails when a page has no `noindex`, when `robots.txt` has no `Disallow: /`, or when `_headers` has no `X-Robots-Tag: noindex, nofollow`.

`previewArguments` is what Node runs to serve the pages, when the preview of Astro or Vite is not enough, as in `["--import", "tsx", "tests/screens/server.ts"]`. The toolkit adds `--port` and its number at the end. An application that needs an account opens its screens this way, with a person signed in and sample records.

`publicKeyFiles` names each file that looks like a key and that anyone may read, such as the key of a test. `toolkit source` refuses any other.

`reexportPaths` names the files and folders that exist to export what others own, such as `source/contract`. Any other file exports only what it declares.

`skippedPageChecks` leaves a page check out of the project, by its name, with the reason, as in `{ "page-head": "the screens sit behind a login" }`. A name that is no check fails, and so does an empty reason. The check still runs when the command names it.

`styleFolders` names the folders whose style sheets and `<style>` blocks Stylelint checks. `toolkit styles` fails when a project has style sheets and none of them is there.

## Continuous integration

Copy `node_modules/@rafaelss95/toolkit/templates/ci.yml` to `.github/workflows/ci.yml`. It calls one reusable workflow that runs everything the toolkit checks, with npm or pnpm, whichever lockfile the project has:

<!-- sort:jobs -->

- `browser` runs the Playwright tests of the project, in one job for each name in `playwright-projects` and each part in `playwright-shards`. A project with long tests asks for more parts, as in `'["1/3", "2/3", "3/3"]'`
- `changed-tests`, on a pull request, runs `toolkit changed-tests` in parts of about the same time for each name in `playwright-projects`
- `check` runs `toolkit check` and the `test` script
- `generated`, with `has-generated-files: true`, makes the files of `generatedFiles` again and fails when one differs from the commit. `system-packages` lists what `apt-get` installs first, such as `ffmpeg`
- `pages`, with `has-site: true`, builds the site and runs `toolkit pages`, in two jobs that share the checks
- `pull-request-title` checks that the title is a Conventional Commit
- `secrets` scans the Git history with gitleaks
- `site`, with `has-site: true`, builds the site and runs `toolkit built-assets`, `toolkit lighthouse`, and `toolkit screenshots`
- `time-limit` runs `toolkit time-limit` after the other jobs, and a private project needs `actions: read` in the permissions of the job that calls them
- `tool-attribution` removes the lines that credit a coding tool from the description, and fails when a commit has one

<!-- /sort:jobs -->

What the jobs need from the project:

<!-- sort:job-needs -->

- `.node-version`, for every job
- `@astrojs/check`, in an Astro project, for `check`
- `@playwright/test`, for `browser`, `changed-tests`, `pages`, and `site`
- `lighthouse`, for `site`

<!-- /sort:job-needs -->

A command that misses one of these packages says which one to install. A project without a site leaves `has-site` out, and one without browser tests leaves `playwright-projects` out.

A job of the project itself goes in the same file and in the list of `all-checks`, the only check a branch rule has to ask for.

The `time-limit` job of the toolkit does not wait for a job of the project. A project with a job of its own also calls `.github/workflows/time-limit.yml`, in a job that needs all the others and runs with `!cancelled()`, so that time counts too.

## Commands

<!-- sort:commands -->

- `toolkit asset-usage` fails on a file in `public` or `src/assets` that neither the site nor a database migration uses
- `toolkit browser-tests [names]` builds the site and runs the Playwright tests of the project, or only the files named, such as `toolkit browser-tests faq header`. It runs with the browsers the machine has, and skips a file that already passed on the same code
- `toolkit built-assets`, after the build, fails on an image in `src/assets` that no built page shows, such as an image imported into a list that no section reads, on an inline script that keeps its line breaks in the built page, on a file that is still encrypted, and on a build over `builtSizeLimits`
- `toolkit changed-test-parts`, in CI, counts the Playwright tests that `toolkit changed-tests` repeats and splits each project of `PLAYWRIGHT_PROJECTS` into parts of about the same time
- `toolkit changed-tests`, in CI, runs the Playwright tests that changed since the branch the pull request goes to three times each, so a test that passes only sometimes fails before the merge
- `toolkit check` runs types, lint, styles, format with `--check`, sorted, source, duplicates, dead-code, asset-usage, and encrypted
- `toolkit commit-message <file>` removes the lines that credit a coding tool from a commit message, for a `commit-msg` hook
- `toolkit commit-title` checks that `COMMIT_TITLE` is a Conventional Commit
- `toolkit dead-code` runs knip, which finds unused files, exports, and dependencies
- `toolkit deliver`, in CI, sends the files of `delivery` that the run made to the `delivered` folder of a private repository
- `toolkit duplicates` runs jscpd, with the project `.jscpd.json` when there is one and otherwise with a limit of 5 lines and 50 tokens, and fails on a block that appears twice
- `toolkit encrypted` fails on a file that `.gitattributes` encrypts with git-crypt and that is committed in plain text
- `toolkit format` formats with oxfmt, the Astro formatter, and the blank line rule for function bodies and `const` declarations, with the shared options when the project has no `.oxfmtrc.json` or Prettier configuration, and puts the rules and properties of each style in order, except in a style with a comment or a `@layer`. It also writes the [list of the docs](#list-of-the-docs). `--check` only reports
- `toolkit generated` makes the files of `generatedFiles` again when something they read changed since `origin/main`, and `--check` fails when one differs from the commit
- `toolkit hooks` writes the Git hooks: `commit-msg` removes the lines that credit a coding tool, and `pre-commit` runs `toolkit check`. A hook the project already has stays, and CI gets none
- `toolkit install-packages`, in CI, installs the browsers and system packages of a job, or puts back the files of an earlier install
- `toolkit lighthouse`, after the build, runs Lighthouse on the phone and desktop presets
- `toolkit lint` runs oxlint with type information
- `toolkit live-site` opens the published pages of `liveSite`, and `--report`, in CI, keeps an issue open while one is broken and undoes the merge that broke it
- `toolkit merge`, in CI, squash merges the oldest pull request that is ready
- `toolkit open`, before a build outside GitHub Actions, opens the encrypted files with the key in `GIT_CRYPT_KEY`, and refuses inside GitHub Actions
- `toolkit pages` opens the built site in Chromium and in the engine of Safari and checks how each page in `toolkit.config.json` looks and moves
- `toolkit pictures`, in CI, encrypts the pictures and the fonts of a build for the cache with the key in `GIT_CRYPT_KEY`, and `--open` puts them back before the next build
- `toolkit pull-request`, in CI, removes the lines that credit a coding tool from the pull request description and fails while a commit still carries them. It also asks for pictures in a pull request that changes the interface
- `toolkit push-branch`, in CI, pushes what `toolkit update-branch` made and shows on the pull request each section that changed, before and after
- `toolkit screenshots` compares each section of the pages with its saved picture, and `--update` saves the new ones
- `toolkit secrets`, in CI, downloads gitleaks, compares it with the checksum of its release, and scans every commit of the Git history
- `toolkit sorted` checks JSON keys, enum members, type fields, type aliases, constant lists, `.gitignore`, and the marked lists in Markdown files
- `toolkit source` checks TypeScript, markup, CSS, names, language, copy, line endings, dependency pins, and the oxlint configuration
- `toolkit styles` runs Stylelint with the project plugins
- `toolkit time-limit`, in CI, fails when the run goes over the time limit and warns when it gets close, with the slowest jobs. The wait for a free machine, the install of browsers and system packages, and the build of the site with its pictures do not count
- `toolkit types` runs `astro check` in an Astro project, which generates its types and fails on a hint, then the TypeScript compiler, and runs the checks that read the type of a value, which are the case of the constants, the comparison of texts, and the reading of a date or a number from a text
- `toolkit unlock`, in CI, installs git-crypt, unlocks the checkout with the key in `GIT_CRYPT_KEY`, and hides the texts of `maskedTexts` in the logs
- `toolkit update-branch`, in CI, brings `main` into a branch and makes its generated files and screenshots again
- `toolkit update-project`, in the CI of this repository, opens the pull request that brings a project to the last version of the toolkit, or updates the open one
- `toolkit update-pull-requests`, in CI, starts that update on every pull request that conflicts with `main`

<!-- /sort:commands -->

## List of the docs

`toolkit format` writes the list of the docs in the `README.md` of a project that has these two lines, each one alone, and `toolkit check` fails while the list is old:

```md
<!-- docs -->
<!-- /docs -->
```

The list has every Markdown file in `docs`, by title, with the first sentence below the title. So each doc starts with a title and a sentence that says what it covers, and nobody writes the list by hand. A project without those lines keeps the list it has.

## Page checks

`toolkit pages` runs after the build of an Astro or a Vite project, on every page listed under `pages` in `toolkit.config.json`. `toolkit source` fails while a page of `src/pages` has no address there. The project installs `@playwright/test` and its browsers, with `playwright install chromium webkit`.

To repeat one part after a fix, name the pages and the checks, as in `toolkit pages home focus-ring`. An unknown name fails and lists the ones that exist, and the run without names covers everything.

The first run of a page without a budget prints the requests and the kilobytes of its first load, ready to copy into the configuration. [docs/testing.md](docs/testing.md#page-checks) says what each check looks for.

## Screenshots

`toolkit screenshots --update` saves a picture of each `main > section` in `tests/screenshots`, on the desktop in both themes, and on the phone, the phone on its side, and the tablet. After that, `toolkit screenshots` fails when a section changes, is new, or is gone, and leaves the new picture and the marked difference in `test-results/screenshots`.

- A page takes its name from `name` in its settings, or else from its address. A page whose address is secret needs a `name`, so the file names do not show it
- A section takes its name from `data-part`, its `id`, or its first class, and a tall one has more than one picture. A page without sections has a picture of each screen
- The page sees the clock stopped at `screenshotTime`, a moment with its time zone, so a countdown or an offer that ends does not change it
- It runs on Linux only, as CI does, since each system draws the letters in its own way. On another system, the [update of a branch](#update-of-a-branch) takes the pictures

## Generated files

A file that a script makes, such as a PDF or a drawing in another size, goes stale when someone changes what it reads. `generatedFiles` lists those scripts in the order they run:

```json
{
  "generatedFiles": [
    {
      "entries": ["scripts/build-menu.ts"],
      "files": ["public/menu.pdf", "src/assets/pages/"],
      "ignoredInputs": ["source/worker.ts"],
      "inputs": ["art/"],
      "script": "menu:build"
    }
  ]
}
```

<!-- sort:generated-files -->

- `entries` are the scripts whose imports count as inputs, followed file by file. Of the copy file, only the texts they use count
- `files` are the files or folders it makes. `toolkit source` asks for their line in `.gitattributes`, so Git never mixes two versions of one
- `ignoredInputs` are inputs that never change the result
- `inputs` are the other files or folders it reads
- `script` is the script in `package.json` that makes them

<!-- /sort:generated-files -->

A picture or a video made again that looks the same keeps the committed file, when the machine has `ffmpeg`.

## Update of a branch

It is off until a project copies `templates/update-branch.yml` and `templates/update-pull-requests.yml` to `.github/workflows`.

- On each push to a pull request, it brings `main` into the branch, makes the generated files and the screenshots again, and pushes them. A conflict in a generated file takes the one of `main` and makes it again. A conflict in a file written by hand stops it, for a person to solve
- A comment on the pull request shows each section that changed, before and after. The pictures come from the repository, so they only show in a public one
- When `main` moves, the second workflow starts that update on every pull request that now conflicts
- With the [token](#token), the push starts the checks. Without it the push comes from the workflow itself, and GitHub starts no check on it
- `system-packages` and `artifact-paths`, both optional, install packages with `apt-get` and attach files to the run

## Update of the toolkit

Each change of `main` in this repository runs `.github/workflows/update-projects.yml`. It opens the pull request `build: update the toolkit` in each project of its list, with the new commit in `package.json` and in the lockfile, and with the changes that come in the description.

- While that pull request is open, the next change goes into it. The branch starts again from the current `main` of the project, so it does not conflict. When someone committed a fix there, the branch stays and the new version goes on top
- A project waits while another open pull request changes its version of the toolkit, since the two would conflict. The first change of the toolkit after that one goes in opens the update
- The workflow merges nothing. In a project with the [automatic merge](#automatic-merge), the update goes in by itself once its checks pass, like any other pull request
- The secret `PROJECTS_TOKEN` of this repository is a fine-grained token of the owner, only for the projects of the list, with permission to write contents and pull requests. A new project goes in the list and in the repositories of that token

## Live site

It is off until a project sets `liveSite` and copies `templates/live-site.yml` to `.github/workflows`. It opens the published pages after each merge and once an hour:

```json
{
  "liveSite": {
    "address": "https://example.com",
    "deployCheck": "Workers Builds",
    "pages": [{ "path": "/", "texts": ["data-part=\"buy-button\""] }],
    "script": "check:price"
  }
}
```

<!-- sort:live-site -->

- `address` is where the site is published
- `deployCheck` is how the name of the check that publishes a commit starts. The workflow waits up to 10 minutes for it
- `pages` are the pages that have to answer, by their final address, since a redirect counts as broken, each with the texts it has to contain
- `script`, optional, is a script of the project with a check of its own, such as the price another service charges. Each line it prints when it fails is a problem

<!-- /sort:live-site -->

A problem that stays for three tries opens an issue, which closes by itself once everything is right.

When the pages worked before the deploy of a merge, or no issue was open, and broke after it, a pull request that undoes the merge opens too.

With the automatic merge on, the undo goes in by itself once its checks pass and the pages are still broken right before the merge, without waiting for review comments. It closes by itself when the pages work again first. Any other `revert` waits for a person. The repository has to let GitHub Actions create pull requests, in Settings, Actions, General. Without that, an issue asks for the undo by hand.

Without `deployCheck` there is no undo, since nothing marks the moment of the deploy, and a problem of `script` never undoes a merge.

## Encrypted files

A public repository gets its CI for free, but everyone can read it. Files that are sold or secret, such as the art of a product, stay in it encrypted with [git-crypt](https://github.com/AGWA/git-crypt), and only CI and the build open them with the key.

- `.gitattributes` marks them with `filter=git-crypt diff=git-crypt`, and `toolkit encrypted`, part of `toolkit check`, fails on one committed in plain text
- No file or folder name carries a secret. A route with a secret in its address is a dynamic route that reads it from an encrypted module
- The key, in base64, is the secret `GIT_CRYPT_KEY` of the repository, which the templates pass to the workflows. With it, each job runs `toolkit unlock` after the install and attaches no file to the run, since anyone can download what a run of a public repository attaches
- `toolkit built-assets` fails when a file reaches the build still encrypted, so a missing key never publishes a broken file
- A build outside GitHub Actions, such as Workers Builds, has no git-crypt. A `prebuild` script that runs `toolkit open` opens the files with the same key, read from the build variables. Inside GitHub Actions it refuses, since a file opened without git-crypt would go into the next commit in plain text
- `toolkit.secret.json`, encrypted, holds what the configuration cannot show: `pages` and `liveSitePages`, joined to `pages` and to the pages of `liveSite`, and `maskedTexts`, the texts that `toolkit unlock` hides in the logs and that the issue and the undo of the live site show as `***`. The other commands read only `toolkit.config.json` while it is still encrypted
- Each page of `pages` there takes a `name`, so its screenshots and reports do not show the address. The addresses of the pages there count as masked texts by themselves. A text that a secret page has to contain shows in the issue of the live site when the page misses it, so a secret one goes in `maskedTexts` too
- While `toolkit.secret.json` is still encrypted, `toolkit live-site`, `toolkit pages`, and `toolkit screenshots` stop and ask for the key, so a missing secret never passes for a working site
- `delivery` names the files that the update of a branch makes for another place, such as the PDFs for a store, and the private repository that gets them in its `delivered` folder, so each file needs its own name. The update sends them with the [token](#token), which then needs to write to that repository too:

```json
{ "delivery": { "files": ["book/out/book.pdf"], "repository": "owner/private-repository" } }
```

A repository that was public with the files open still shows them in its history, also after a rewrite, since GitHub keeps the commits of every pull request. That one turns private, and a new public one starts with the files already encrypted.

## Counted text

A text with a count picks the singular or the plural by itself:

```ts
import { countedText, countForm } from '@rafaelss95/toolkit/counted-text';

countedText(1, 'uva', 'uvas'); // 1 uva
countedText(1500, 'uva', 'uvas'); // 1.500 uvas
countForm(2, 'madura', 'maduras'); // maduras
```

The number is written the way Brazilian Portuguese does, unless a fourth argument names another language.

## Dates and numbers

JavaScript reads a wrong text without an error: `Number('')` is 0, `Number('12px')` is `NaN`, and `new Date('2026-02-30')` is March 2. `parsed-date` and `parsed-number` check the text before they read it, and `toolkit types` refuses every other way:

```ts
import { calendarDateFrom, instantFrom } from '@rafaelss95/toolkit/parsed-date';
import { numberFrom, numberOrNull } from '@rafaelss95/toolkit/parsed-number';

calendarDateFrom('2026-12-26'); // { day: 26, month: 12, year: 2026 }
calendarDateFrom('2026-02-30'); // RangeError
instantFrom('2026-12-26T09:00:00-03:00'); // Date
instantFrom('2026-12-26T09:00:00'); // RangeError, it has no time zone
numberFrom('28.9'); // 28.9
numberFrom(''); // RangeError
numberOrNull('abc'); // null
```

- A name that ends in `From` is for a text the project writes, such as an attribute or a setting. A wrong one is a mistake in the code, so it throws a `RangeError`
- A name that ends in `OrNull` is for a text from outside, such as an address, a form, or what the browser keeps. The type makes the caller say what a wrong one means
- `calendarDateAt(new Date(), 'America/Maceio')` is the day of a moment in a time zone
- `hexadecimalFrom()` and `hexadecimalOrNull()` read a number of base sixteen, such as a part of a color

A day has the same fields as `Temporal.PlainDate`, and a wrong text throws the same error, so both can turn to `Temporal` when every browser and Node version in use has it.

## Tool attribution

Coding tools sign their work: `Co-authored-by: Claude …`, `🤖 Generated with …`, `Claude-Session: …`, and the like. With squash merges, the pull request description becomes the commit on `main`, and GitHub adds the co-authors of the squashed commits. The toolkit keeps those lines out of the history in two places:

- A `commit-msg` hook, which `toolkit hooks` writes, removes them as the commit is written.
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

It is off until a project copies `templates/merge-pull-requests.yml` to `.github/workflows`. It runs when the CI ends, when the update of the branch ends, when a review app such as Bugbot ends its checks, and once an hour. It merges one pull request at a time.

- It merges with the [token](#token). Without it the workflow only lists what is ready, because a push to `main` with the token of the workflow starts no other workflow
- `required-workflows` lists, with commas, the workflows that must have passed on the current commit of `main`
- The CI of the project needs a job named `all-checks` that waits for every other job

This repository merges its own pull requests the same way, with `.github/workflows/merge.yml` and its own `TOOLKIT_TOKEN`.

[docs/testing.md](docs/testing.md#automatic-merge) lists what makes a pull request ready. The commit keeps the title and the description, without the lines that credit a tool and without the summary of a review bot. To hold a pull request, convert it to a draft.

## Token

One token serves the automatic merge, the update of a branch, and the undo of the live site. It is a fine-grained token of the repository owner, only for that repository, with permission to write contents. The templates read it from the secret `TOOLKIT_TOKEN`. A project that keeps it under another name changes that line in its copy of the template.

## Secrets

The CI above scans the Git history with gitleaks. A project with a CI of its own can call that workflow alone:

```yaml
jobs:
  secrets:
    uses: rafaelss95/toolkit/.github/workflows/secrets.yml@main
```

## Rules

[docs/coding-standards.md](docs/coding-standards.md) lists the rules, and [docs/testing.md](docs/testing.md) lists the checks.

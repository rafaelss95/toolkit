const INTERFACE_FILE_PATTERN = /^src\/.+\.(?:astro|css|svg|tsx)$/u;
const NOTHING_VISIBLE_PATTERN = /^[\t *_-]*no visible change[\t *._]*$/imu;
const PICTURE_PATTERN = /!\[[^\]]*\]\(|<(?:img|video)\b|github\.com\/user-attachments\/assets\//iu;
const UNDO_TITLE_PATTERN = /^revert\b/iu;

export function pullRequestPictureProblems({
  changedPaths,
  description,
  title,
}: PullRequestChange): ReadonlyArray<string> {
  const changedPath = changedPaths.find((path) => INTERFACE_FILE_PATTERN.test(path));
  if (
    changedPath == null ||
    NOTHING_VISIBLE_PATTERN.test(description) ||
    PICTURE_PATTERN.test(description) ||
    UNDO_TITLE_PATTERN.test(title)
  ) {
    return [];
  }
  return [
    `the pull request changes ${changedPath} and shows no picture, add one from before and one from after to the description, or write "No visible change" on a line of its own, and run this job again`,
  ];
}

type PullRequestChange = {
  changedPaths: ReadonlyArray<string>;
  description: string;
  title: string;
};

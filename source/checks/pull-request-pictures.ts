const interfaceFilePattern = /^src\/.+\.(?:astro|css|svg|tsx)$/u;
const nothingVisiblePattern = /^[\t *_-]*no visible change[\t *._]*$/imu;
const picturePattern = /!\[[^\]]*\]\(|<(?:img|video)\b|github\.com\/user-attachments\/assets\//iu;
const undoTitlePattern = /^revert\b/iu;

export function pullRequestPictureProblems({
  changedPaths,
  description,
  title,
}: PullRequestChange): ReadonlyArray<string> {
  const changedPath = changedPaths.find((path) => interfaceFilePattern.test(path));
  if (
    changedPath == null ||
    nothingVisiblePattern.test(description) ||
    picturePattern.test(description) ||
    undoTitlePattern.test(title)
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

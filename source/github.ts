const API_ADDRESS = 'https://api.github.com';

export async function gitHubAnswer({
  fields = null,
  method = 'GET',
  path,
  token,
}: GitHubRequest): Promise<GitHubAnswer> {
  const response = await fetch(`${API_ADDRESS}/${path}`, {
    body: fields == null ? null : JSON.stringify(fields),
    headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}` },
    method,
  });
  const value: unknown = await response.json();
  return { isSuccessful: response.ok, statusNumber: response.status, value };
}

export type GitHubAnswer = { isSuccessful: boolean; statusNumber: number; value: unknown };

type GitHubRequest = {
  fields?: Readonly<Record<string, unknown>> | null;
  method?: string;
  path: string;
  token: string;
};

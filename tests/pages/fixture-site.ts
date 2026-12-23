import type { Server } from 'node:http';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { afterEach } from 'vitest';
import { MissingFixtureError } from '#tests/pages/missing-fixture-error';

const FOUND_STATUS_NUMBER = 200;
const NOT_FOUND_STATUS_NUMBER = 404;
const servers: Server[] = [];

afterEach(() => {
  for (const server of servers.splice(0)) {
    server.close();
  }
});

export async function fixtureSite(files: Readonly<Record<string, SiteFile>>): Promise<string> {
  const server = createServer(({ url = '/' }, response) => {
    const file = files[url];
    response.writeHead(file == null ? NOT_FOUND_STATUS_NUMBER : FOUND_STATUS_NUMBER, {
      'content-type': file?.type ?? 'text/plain',
    });
    response.end(file?.body ?? 'Not found');
  });
  servers.push(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (address == null || typeof address === 'string') {
    throw new MissingFixtureError('port for the site');
  }
  return `http://127.0.0.1:${String(address.port)}/`;
}

type SiteFile = { body: Uint8Array | string; type: string };

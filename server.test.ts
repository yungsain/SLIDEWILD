import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createSlidewildServer } from './server';

test('server health and WebSocket origin policy work', async () => {
  const { server } = createSlidewildServer();
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const wsUrl = `ws://127.0.0.1:${address.port}/ws`;
  let client: WebSocket | undefined;

  try {
    const response = await fetch(`${baseUrl}/api/health`);
    assert.equal(response.status, 200);
    const health = await response.json() as { ok: boolean; rooms: number; clients: number; uptimeSec: number };
    assert.equal(health.ok, true);
    assert.equal(health.rooms, 0);
    assert.equal(health.clients, 0);
    assert.equal(typeof health.uptimeSec, 'number');

    const denied = new WebSocket(wsUrl, { origin: 'https://untrusted.example' });
    denied.on('error', () => undefined);
    const deniedStatus = await new Promise<number>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('WebSocket origin check timed out')), 3000);
      denied.once('unexpected-response', (_request, res) => {
        clearTimeout(timeout);
        resolve(res.statusCode ?? 0);
      });
      denied.once('open', () => {
        clearTimeout(timeout);
        reject(new Error('Untrusted origin was accepted'));
      });
    });
    assert.equal(deniedStatus, 403);

    client = new WebSocket(wsUrl, { origin: baseUrl });
    const welcome = await new Promise<string>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('WebSocket welcome timed out')), 3000);
      client?.once('message', (data) => {
        clearTimeout(timeout);
        resolve(data.toString());
      });
      client?.once('error', (error) => {
        clearTimeout(timeout);
        reject(error);
      });
    });
    assert.equal(JSON.parse(welcome).type, 'welcome');
  } finally {
    if (client && client.readyState !== WebSocket.CLOSED) {
      await new Promise<void>((resolve) => {
        client?.once('close', () => resolve());
        client?.close();
      });
    }
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  }
});

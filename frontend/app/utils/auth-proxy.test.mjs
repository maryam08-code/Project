import test from 'node:test';
import assert from 'node:assert/strict';
import { proxyAuth } from './auth-proxy.mjs';

const login = () => new Request('http://localhost/api/auth/login', {
  method: 'POST', body: JSON.stringify({ username: 'example', password: 'secret' })
});

for (const status of [200, 401, 403, 422, 500]) {
  test(`preserves JSON backend response ${status} and sends credentials once`, async () => {
    let calls = 0;
    const payload = status === 200 ? { token: 'token', user: { username: 'example' } } : { message: 'Backend message' };
    const response = await proxyAuth(login(), 'auth/login', {
      backendUrl: 'http://backend/api/',
      fetchImpl: async (url, options) => {
        calls++;
        assert.equal(url, 'http://backend/api/auth/login');
        assert.equal(options.method, 'POST');
        assert.equal(JSON.parse(options.body).username, 'example');
        assert.equal(options.cache, 'no-store');
        assert.equal(options.headers.Connection, 'close');
        return Response.json(payload, { status });
      }
    });
    assert.equal(calls, 1);
    assert.equal(response.status, status);
    assert.deepEqual(await response.json(), payload);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  });
}

for (const failure of ['connection reset', 'timeout', 'html']) {
  test(`returns JSON 503 for ${failure} without replaying login`, async () => {
    let calls = 0;
    const response = await proxyAuth(login(), 'auth/login', {
      fetchImpl: async () => {
        calls++;
        if (failure === 'html') return new Response('Internal Server Error', { status: 500 });
        throw new Error(failure);
      }
    });
    assert.equal(calls, 1);
    assert.equal(response.status, 503);
    assert.match((await response.json()).message, /tanpa perlu refresh/);
  });
}

test('health probe forwards GET without a body', async () => {
  const response = await proxyAuth(new Request('http://localhost/api/health'), 'health', {
    fetchImpl: async (url, options) => {
      assert.ok(url.endsWith('/health'));
      assert.equal(options.method, 'GET');
      assert.equal(options.body, undefined);
      return Response.json({ database: 'connected' });
    }
  });
  assert.equal(response.status, 200);
});

import { afterEach, expect, test, vi } from 'vitest';
import { api, ApiError, createQueryClient, onUnauthorized } from './api';

afterEach(() => vi.unstubAllGlobals());

function mockFetch(respond: () => Response) {
  const fetchMock = vi.fn<typeof fetch>(async () => respond());
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function errorResponse(status: number, code: string, fields?: Record<string, string>) {
  return Response.json({ error: { code, message: `${code} happened`, fields } }, { status });
}

test.each(['post', 'put', 'patch', 'delete'] as const)('%s sends the CSRF header', async (verb) => {
  const fetchMock = mockFetch(() => Response.json({}));
  await api[verb]('/things');
  const [url, init] = fetchMock.mock.calls[0];
  expect(url).toBe('/api/things');
  expect(init?.method).toBe(verb.toUpperCase());
  expect(init?.credentials).toBe('include');
  expect(new Headers(init?.headers).get('X-OrgTrack')).toBe('1');
});

test('get has no CSRF header', async () => {
  const fetchMock = mockFetch(() => Response.json({ items: [] }));
  await expect(api.get('/things')).resolves.toEqual({ items: [] });
  expect(new Headers(fetchMock.mock.calls[0][1]?.headers).has('X-OrgTrack')).toBe(false);
});

test('sends JSON bodies', async () => {
  const fetchMock = mockFetch(() => Response.json({}));
  await api.post('/things', { a: 1 });
  const init = fetchMock.mock.calls[0][1];
  expect(init?.body).toBe('{"a":1}');
  expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json');
});

test('upload leaves the multipart content type to the browser', async () => {
  const fetchMock = mockFetch(() => Response.json({}));
  const form = new FormData();
  await api.upload('/files', form);
  const init = fetchMock.mock.calls[0][1];
  expect(init?.body).toBe(form);
  expect(new Headers(init?.headers).has('Content-Type')).toBe(false);
  expect(new Headers(init?.headers).get('X-OrgTrack')).toBe('1');
});

test('returns nothing for 204', async () => {
  mockFetch(() => new Response(null, { status: 204 }));
  await expect(api.post('/auth/logout')).resolves.toBeUndefined();
});

test('parses the error shape', async () => {
  mockFetch(() => errorResponse(400, 'VALIDATION', { title: 'Required' }));
  const error = await api.post('/things', {}).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({
    status: 400,
    code: 'VALIDATION',
    message: 'VALIDATION happened',
    fields: { title: 'Required' },
  });
});

test('still throws ApiError when the error is not JSON or the network fails', async () => {
  mockFetch(() => new Response('<html>bad gateway</html>', { status: 502 }));
  await expect(api.get('/things')).rejects.toMatchObject({ status: 502, code: 'UNKNOWN' });
  mockFetch(() => {
    throw new TypeError('fetch failed');
  });
  await expect(api.get('/things')).rejects.toMatchObject({ status: 0, code: 'NETWORK' });
});

test('tells listeners about a 401 and about nothing else', async () => {
  const listener = vi.fn();
  const unsubscribe = onUnauthorized(listener);
  mockFetch(() => errorResponse(403, 'FORBIDDEN'));
  await expect(api.get('/things')).rejects.toThrow();
  expect(listener).not.toHaveBeenCalled();
  mockFetch(() => errorResponse(401, 'UNAUTHENTICATED'));
  await expect(api.get('/things')).rejects.toThrow();
  expect(listener).toHaveBeenCalledOnce();
  unsubscribe();
  await expect(api.get('/things')).rejects.toThrow();
  expect(listener).toHaveBeenCalledOnce();
});

test('queries stay fresh for 30 s and do not retry 4xx errors', () => {
  const options = createQueryClient().getDefaultOptions().queries;
  const retry = options?.retry as (failureCount: number, error: Error) => boolean;
  expect(options?.staleTime).toBe(30_000);
  expect(retry(0, new ApiError(404, 'NOT_FOUND', 'gone'))).toBe(false);
  expect(retry(0, new ApiError(500, 'UNKNOWN', 'boom'))).toBe(true);
  expect(retry(2, new ApiError(500, 'UNKNOWN', 'boom'))).toBe(false);
});

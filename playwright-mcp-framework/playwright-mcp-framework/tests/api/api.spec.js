/**
 * API TESTS
 * REST API validation — status codes, response schemas, latency, auth, and CRUD flows.
 * Uses Playwright's native APIRequestContext (no extra libraries needed).
 */

const { test, expect } = require('@playwright/test');

const BASE = process.env.API_BASE_URL || 'https://jsonplaceholder.typicode.com';

// ─── Schema validators ──────────────────────────────────────────────────────
function isValidPost(obj) {
  return (
    typeof obj.id     === 'number' &&
    typeof obj.userId === 'number' &&
    typeof obj.title  === 'string' &&
    typeof obj.body   === 'string'
  );
}

function isValidUser(obj) {
  return (
    typeof obj.id       === 'number' &&
    typeof obj.name     === 'string' &&
    typeof obj.email    === 'string' &&
    typeof obj.username === 'string'
  );
}

test.describe('API Test Suite', () => {

  // ─── GET ──────────────────────────────────────────────────────────────────

  test('TC-A01: GET /posts returns 200 with array of posts', async ({ request }) => {
    const start    = Date.now();
    const response = await request.get(`${BASE}/posts`);
    const latency  = Date.now() - start;

    expect(response.status()).toBe(200);
    expect(latency).toBeLessThan(3000); // < 3s

    const posts = await response.json();
    expect(Array.isArray(posts)).toBeTruthy();
    expect(posts.length).toBeGreaterThan(0);
    expect(isValidPost(posts[0])).toBeTruthy();
    console.log(`✅ TC-A01: ${posts.length} posts returned in ${latency}ms`);
  });

  test('TC-A02: GET /posts/:id returns correct single post', async ({ request }) => {
    const response = await request.get(`${BASE}/posts/1`);
    expect(response.status()).toBe(200);

    const post = await response.json();
    expect(post.id).toBe(1);
    expect(isValidPost(post)).toBeTruthy();
  });

  test('TC-A03: GET /posts/:id with non-existent ID returns 404', async ({ request }) => {
    const response = await request.get(`${BASE}/posts/99999`);
    expect(response.status()).toBe(404);
  });

  test('TC-A04: GET /users returns valid user schema', async ({ request }) => {
    const response = await request.get(`${BASE}/users`);
    expect(response.status()).toBe(200);

    const users = await response.json();
    expect(Array.isArray(users)).toBeTruthy();
    users.forEach((user) => {
      expect(isValidUser(user)).toBeTruthy();
    });
  });

  // ─── POST ─────────────────────────────────────────────────────────────────

  test('TC-A05: POST /posts creates a new resource', async ({ request }) => {
    const payload = { title: 'MCP Test Post', body: 'Created by Playwright MCP', userId: 1 };
    const response = await request.post(`${BASE}/posts`, { data: payload });

    expect(response.status()).toBe(201);

    const created = await response.json();
    expect(created.title).toBe(payload.title);
    expect(created.body).toBe(payload.body);
    expect(typeof created.id).toBe('number');
  });

  test('TC-A06: POST /posts with missing required fields', async ({ request }) => {
    const response = await request.post(`${BASE}/posts`, { data: {} });
    // JSONPlaceholder still returns 201 — in real apps expect 400/422
    const status = response.status();
    expect([201, 400, 422]).toContain(status);
  });

  // ─── PUT ──────────────────────────────────────────────────────────────────

  test('TC-A07: PUT /posts/:id updates an existing resource', async ({ request }) => {
    const payload = { id: 1, title: 'Updated Title', body: 'Updated body text', userId: 1 };
    const response = await request.put(`${BASE}/posts/1`, { data: payload });

    expect(response.status()).toBe(200);
    const updated = await response.json();
    expect(updated.title).toBe(payload.title);
  });

  // ─── PATCH ────────────────────────────────────────────────────────────────

  test('TC-A08: PATCH /posts/:id partially updates a resource', async ({ request }) => {
    const response = await request.patch(`${BASE}/posts/1`, { data: { title: 'Patched Title' } });
    expect(response.status()).toBe(200);

    const patched = await response.json();
    expect(patched.title).toBe('Patched Title');
  });

  // ─── DELETE ───────────────────────────────────────────────────────────────

  test('TC-A09: DELETE /posts/:id removes the resource', async ({ request }) => {
    const response = await request.delete(`${BASE}/posts/1`);
    expect(response.status()).toBe(200);
  });

  // ─── Headers & Content-Type ───────────────────────────────────────────────

  test('TC-A10: Response Content-Type is application/json', async ({ request }) => {
    const response = await request.get(`${BASE}/posts/1`);
    const contentType = response.headers()['content-type'] || '';
    expect(contentType).toContain('application/json');
  });

  // ─── Query Params ─────────────────────────────────────────────────────────

  test('TC-A11: GET /posts with query filters returns filtered results', async ({ request }) => {
    const response = await request.get(`${BASE}/posts?userId=1`);
    expect(response.status()).toBe(200);

    const posts = await response.json();
    posts.forEach((post) => expect(post.userId).toBe(1));
  });

  // ─── Latency under load ───────────────────────────────────────────────────

  test('TC-A12: API handles concurrent requests within latency SLA', async ({ request }) => {
    const start = Date.now();
    const requests = Array.from({ length: 10 }, (_, i) =>
      request.get(`${BASE}/posts/${i + 1}`)
    );
    const responses = await Promise.all(requests);
    const elapsed = Date.now() - start;

    responses.forEach((r) => expect(r.status()).toBe(200));
    console.log(`⚡ 10 concurrent requests completed in ${elapsed}ms`);
    expect(elapsed).toBeLessThan(10000);
  });

});

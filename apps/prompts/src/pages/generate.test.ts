import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDB } from '../lib/db';
import { createAuth } from '../lib/auth';
import { POST } from './api/generate';

let dir: string;
const auth = createAuth('pw');
let db: ReturnType<typeof createDB>;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'prompts-gen-test-'));
  db = createDB(join(dir, 'prompts.db'));
  delete process.env.OPENROUTER_API_KEY;
});
afterEach(() => rmSync(dir, { recursive: true }));

const ctx = (authed: boolean) => ({
  request: new Request('http://localhost/api/generate', {
    method: 'POST',
    headers: authed ? { cookie: `session=${auth.sessionToken()}` } : {},
    body: new URLSearchParams({ content: 'Write a haiku' }),
  }),
  locals: { db, auth },
} as any);

describe('POST /api/generate', () => {
  it('redirects unauthenticated requests to /login', async () => {
    const res = await POST(ctx(false));
    expect(res.status).toBe(302);
  });

  it('returns 503 when OPENROUTER_API_KEY is not set', async () => {
    const res = await POST(ctx(true));
    expect(res.status).toBe(503);
  });
});

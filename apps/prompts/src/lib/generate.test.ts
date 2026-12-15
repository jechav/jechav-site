import { describe, it, expect, vi } from 'vitest';
import { generateTitleAndTags, parseModelReply, GenerateError } from './generate';

const ok = (text: string) =>
  new Response(JSON.stringify({ choices: [{ message: { content: text } }] }), { status: 200 });
const base = { apiKey: 'k', backoffMs: 0 };

describe('parseModelReply', () => {
  it('parses fenced JSON and normalizes tags', () => {
    const r = parseModelReply('```json\n{"title":"\\"Haiku Writer\\"","tags":["Writing"," Creative Work ","writing"]}\n```');
    expect(r).toEqual({ title: 'Haiku Writer', tags: ['writing', 'creative-work'] });
  });
  it('throws without a title', () => {
    expect(() => parseModelReply('{"tags":[]}')).toThrow(GenerateError);
  });
});

describe('generateTitleAndTags', () => {
  it('fails with 503 when no key is configured', async () => {
    await expect(generateTitleAndTags('x', { apiKey: undefined })).rejects.toMatchObject({ status: 503 });
  });

  it('returns title and tags on success and sends the key', async () => {
    const f = vi.fn().mockResolvedValue(ok('{"title":"T","tags":["a"]}'));
    const r = await generateTitleAndTags('hello', { ...base, fetchImpl: f });
    expect(r).toEqual({ title: 'T', tags: ['a'] });
    expect(f.mock.calls[0][1].headers.authorization).toBe('Bearer k');
  });

  it('retries on 429 then succeeds', async () => {
    const f = vi.fn()
      .mockResolvedValueOnce(new Response('', { status: 429 }))
      .mockResolvedValueOnce(ok('{"title":"T","tags":[]}'));
    const r = await generateTitleAndTags('hello', { ...base, fetchImpl: f });
    expect(r.title).toBe('T');
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('surfaces 429 after exhausting retries', async () => {
    const f = vi.fn().mockImplementation(async () => new Response('', { status: 429 }));
    await expect(generateTitleAndTags('hello', { ...base, fetchImpl: f })).rejects.toMatchObject({ status: 429 });
    expect(f).toHaveBeenCalledTimes(3);
  });

  it('does not retry auth errors', async () => {
    const f = vi.fn().mockResolvedValue(new Response('', { status: 401 }));
    await expect(generateTitleAndTags('hello', { ...base, fetchImpl: f })).rejects.toMatchObject({ status: 502 });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('retries network failures', async () => {
    const f = vi.fn()
      .mockRejectedValueOnce(new TypeError('fetch failed'))
      .mockResolvedValueOnce(ok('{"title":"T","tags":[]}'));
    await expect(generateTitleAndTags('hello', { ...base, fetchImpl: f })).resolves.toBeTruthy();
  });
});

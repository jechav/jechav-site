import type { APIRoute } from 'astro';
import type { createAuth } from '../../lib/auth';
import type { createDB } from '../../lib/db';
import { requireAuth } from './prompts';
import { GenerateError, generateTitleAndTags } from '../../lib/generate';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export const POST: APIRoute = async ({ request, locals }) => {
  const auth = locals.auth as ReturnType<typeof createAuth>;
  const db   = locals.db  as ReturnType<typeof createDB>;

  const denied = requireAuth(request, auth);
  if (denied) return denied;

  const data    = await request.formData();
  const content = data.get('content')?.toString() ?? '';

  try {
    const result = await generateTitleAndTags(content, {
      apiKey: process.env.OPENROUTER_API_KEY,
      model: process.env.OPENROUTER_MODEL,
      existingTags: db.getTags(),
    });
    return json(result);
  } catch (err) {
    if (err instanceof GenerateError) return json({ error: err.message }, err.status);
    return json({ error: 'Generation failed.' }, 500);
  }
};

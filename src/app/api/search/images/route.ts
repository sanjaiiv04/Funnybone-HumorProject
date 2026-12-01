import { createClient } from '@/utils/supabase/server';
import { createQueryInterpreter } from '@/utils/query-context';
import { fetchImageSearch } from '@/utils/image-search';
import type { SearchPeriod } from '@/utils/image-search';

export const runtime = 'nodejs';
const interpret = createQueryInterpreter();

export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return Response.json({ error: 'Invalid origin' }, { status: 403 });
  }
  if (Number(request.headers.get('content-length')) > 2048) {
    return Response.json({ error: 'Query too long' }, { status: 413 });
  }
  let query: string, period: SearchPeriod;
  try {
    const text = await request.text();
    if (text.length > 2048) throw new Error('Too long');
    const body = JSON.parse(text);
    if (typeof body.query !== 'string' || body.query.trim().length < 2 ||
      body.query.length > 200 || !['all', 'year', 'past30', 'week'].includes(body.period)) {
      throw new Error('Invalid input');
    }
    query = body.query.trim(); period = body.period;
  } catch {
    return Response.json({ error: 'Invalid search' }, { status: 400 });
  }
  const context = await interpret(query, process.env.GROQ_API_KEY, fetch, Date.now(), 'all');
  let captions: Awaited<ReturnType<typeof fetchImageSearch>> = [];
  let imageError = '';
  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) {
      imageError = 'Sign in to include image matches.';
    } else {
      captions = await fetchImageSearch(supabase, query, context.queries, period);
    }
  } catch {
    imageError = 'Image matches are unavailable. Caption search is still available.';
  }
  return Response.json({ captions, queries: context.queries, mode: context.mode, imageError }, {
    headers: { 'Cache-Control': 'no-store' },
  });
}

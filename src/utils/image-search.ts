import type { SupabaseClient } from '@supabase/supabase-js';

export type SearchPeriod = 'all' | 'year' | 'past30' | 'week';
export type SearchCaption = {
  id: string; content: string; image_url: string; like_count: number;
  is_common_use: boolean; created_at: string; match_rank?: number;
};

/** Only letters, numbers and spaces enter PostgREST filters; never accept raw filter syntax. */
export function imageSearchTerms(input: string): string[] {
  const subject = input.normalize('NFKC').toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim()
    .replace(new RegExp(
      '^(?:please\\s+)?(?:(?:show|give|find|get)(?:\\s+me)?\\s+)?' +
      '(?:the\\s+|some\\s+)?(?:memes?|captions?|images?|photos?|pictures?)' +
      '(?:\\s+(?:of|about|with|showing|featuring))?(?:\\s+|$)', 'u'), '');
  const filler = new Set(['a', 'an', 'the', 'of', 'with', 'in', 'at', 'and']);
  return [...new Set(subject.split(' ').filter(word => word && !filler.has(word)))].slice(0, 12);
}

export function imageSearchFilter(terms: string[]): string {
  const fields = ['image_description', 'celebrity_recognition', 'additional_context'];
  return `and(${terms.map(term =>
    `or(${fields.map(field => `${field}.ilike.%${term}%`).join(',')})`).join(',')})`;
}

export function imageQueryVariants(query: string, alternatives: string[]): string[][] {
  const variants = /\b(no|not|without|except|exclude|excluding)\b/i.test(query)
    ? [query] : [query, ...alternatives.slice(0, 4)];
  const seen = new Set<string>();
  return variants.map(imageSearchTerms).filter(terms => {
    const key = terms.join(' ');
    if (!key || seen.has(key)) return false;
    seen.add(key); return true;
  });
}

export function periodStart(period: SearchPeriod, now = new Date()): string | null {
  if (period === 'all') return null;
  const since = new Date(now);
  if (period === 'year') since.setFullYear(now.getFullYear() - 1);
  else since.setDate(now.getDate() - (period === 'week' ? 7 : 30));
  return since.toISOString();
}

/** Uses the caller's Supabase session and existing RLS; returns only public images/captions. */
export async function fetchImageSearch(
  supabase: SupabaseClient, query: string, alternatives: string[], period: SearchPeriod,
): Promise<SearchCaption[]> {
  const imageRanks = new Map<string, number>();
  const variants = imageQueryVariants(query, alternatives);
  for (const [rank, terms] of variants.entries()) {
    const { data, error } = await supabase.from('images').select('id')
      .eq('is_public', true).or(imageSearchFilter(terms))
      .order('created_datetime_utc', { ascending: false }).order('id').limit(100);
    if (error) throw new Error('Image search is unavailable. Please try again.');
    for (const image of data ?? []) {
      if (!imageRanks.has(image.id)) imageRanks.set(image.id, rank);
    }
  }
  if (!imageRanks.size) return [];
  const captions: Array<SearchCaption & { image_id: string }> = [];
  // Keep URL sizes bounded and fetch direct image matches before expanded matches.
  for (let rank = 0; rank < variants.length; rank++) {
    const imageIds = [...imageRanks].filter(([, value]) => value === rank).map(([id]) => id);
    if (!imageIds.length || captions.length >= 100) continue;
    let request = supabase.from('captions').select(`
      id, content, image_id, like_count, created_datetime_utc,
      images!inner(url, is_common_use, is_public)
    `).eq('is_public', true).eq('images.is_public', true).in('image_id', imageIds);
    const since = periodStart(period);
    if (since) request = request.gte('created_datetime_utc', since);
    const { data, error } = await request.order('like_count', { ascending: false })
      .order('created_datetime_utc', { ascending: false }).order('id').limit(100 - captions.length);
    if (error) throw new Error('Image search is unavailable. Please try again.');
    for (const row of data ?? []) {
      // The relation is many-to-one; untyped Supabase clients infer it as an array.
      const image = row.images as unknown as {
        url: string | null; is_common_use: boolean | null;
      };
      captions.push({ id: row.id, content: row.content ?? '', image_id: row.image_id,
        image_url: image.url ?? '', like_count: row.like_count ?? 0,
        is_common_use: image.is_common_use ?? false, created_at: row.created_datetime_utc,
        match_rank: rank });
    }
  }
  return captions;
}

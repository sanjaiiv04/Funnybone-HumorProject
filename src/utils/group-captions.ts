export type GroupableCaption = {
  id: string; image_id?: string | null; image_url: string; content: string; like_count: number;
};

export type CaptionImageGroup<T extends GroupableCaption> = {
  key: string; imageUrl: string; captions: T[];
};

/** Group after search/topic filtering, preserving relevance order within and across groups. */
export function groupCaptionsByImage<T extends GroupableCaption>(
  captions: T[],
): CaptionImageGroup<T>[] {
  const groups = new Map<string, CaptionImageGroup<T>>();
  const seen = new Set<string>();
  for (const caption of captions) {
    if (seen.has(caption.id)) continue;
    seen.add(caption.id);
    // Feed and database search return image IDs. URL supports older/cached feed payloads.
    const key = caption.image_id ? `image:${caption.image_id}` :
      caption.image_url ? `url:${caption.image_url.split('?')[0]}` : `caption:${caption.id}`;
    const existing = groups.get(key);
    if (existing) existing.captions.push(caption);
    else groups.set(key, { key, imageUrl: caption.image_url, captions: [caption] });
  }
  return [...groups.values()];
}

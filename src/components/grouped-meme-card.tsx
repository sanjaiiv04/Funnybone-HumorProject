"use client";

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Bookmark, ChevronDown, ChevronUp, Share2 } from 'lucide-react';
import { BrandImage } from '@/components/brand-image';
import ShareModal from '@/components/share-modal';
import { buildCaptionShareUrl } from '@/utils/site-url';
import type { CaptionImageGroup, GroupableCaption } from '@/utils/group-captions';

type Props<T extends GroupableCaption> = {
  group: CaptionImageGroup<T>;
  image: ReactNode;
  scrollKey: string;
  scrollPositions: Map<string, number>;
  userVotes: Record<string, 1 | -1 | null>;
  savedCaptionIds: string[];
  onOpen: (captionId: string) => void;
  onVote: (captionId: string, vote: 1 | -1) => void;
  onSave: (captionId: string) => void;
};

export function GroupedMemeCard<T extends GroupableCaption>({
  group, image, scrollKey, scrollPositions, userVotes, savedCaptionIds, onOpen, onVote, onSave,
}: Props<T>) {
  const captionPanel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (captionPanel.current) {
      captionPanel.current.scrollTop = scrollPositions.get(scrollKey) ?? 0;
    }
  }, [scrollKey, scrollPositions]);
  const headingId = useId();
  const helpId = useId();
  const [share, setShare] = useState<{ id: string; sequence: number } | null>(null);
  const count = group.captions.length;
  return (
    <article className="min-w-0 w-full max-w-[360px] mx-auto self-start overflow-hidden
      rounded-xl border border-border bg-card text-card-foreground">
      <div className="flex items-center justify-between gap-2 p-3">
        <div className="flex items-center gap-2">
          <BrandImage variant="mark" alt="Crackd" className="w-6 h-6" />
          <span className="text-primary text-sm font-bold">Crackd</span>
        </div>
        <h2 id={headingId} className="text-sm font-medium">
          {count} matching {count === 1 ? 'caption' : 'captions'}
        </h2>
      </div>
      <button type="button" onClick={() => onOpen(group.captions[0].id)}
        aria-label="Open image and first matching caption"
        className="block h-64 w-full focus-visible:outline focus-visible:outline-2
          focus-visible:outline-primary focus-visible:outline-offset-[-2px]">
        {image}
      </button>
      {count > 1 && <p id={helpId} className="px-3 py-2 text-xs text-muted-foreground border-b">
        Scroll here for more captions. Select one to open the full meme.
      </p>}
      <div ref={captionPanel}
        onScroll={event => scrollPositions.set(scrollKey, event.currentTarget.scrollTop)}
        role="region" aria-labelledby={headingId}
        aria-describedby={count > 1 ? helpId : undefined} tabIndex={0}
        className="max-h-72 overflow-y-auto overscroll-y-contain
          focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary
          focus-visible:outline-offset-[-2px]">
        <ul className="divide-y divide-border">
          {group.captions.map((caption, index) => {
            const vote = userVotes[caption.id] ?? null;
            const saved = savedCaptionIds.includes(caption.id);
            return (
              <li key={caption.id} className="p-3 space-y-3">
                <button type="button" onClick={() => onOpen(caption.id)}
                  aria-label={`Open caption ${index + 1}: ${caption.content}`}
                  className="block w-full text-left text-sm leading-relaxed break-words
                    hover:text-primary focus-visible:outline focus-visible:outline-2
                    focus-visible:outline-primary">
                  {caption.content}
                </button>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button type="button" aria-label={`Upvote caption ${index + 1}`}
                      aria-pressed={vote === 1} onClick={() => onVote(caption.id, 1)}
                      className={`rounded p-2 hover:bg-primary/10 ${
                        vote === 1 ? 'text-primary' : 'text-muted-foreground'}`}>
                      <ChevronUp className="h-4 w-4" />
                    </button>
                    <span className="text-xs tabular-nums" aria-label="Caption score">
                      {caption.like_count}
                    </span>
                    <button type="button" aria-label={`Downvote caption ${index + 1}`}
                      aria-pressed={vote === -1} onClick={() => onVote(caption.id, -1)}
                      className={`rounded p-2 hover:bg-primary/10 ${
                        vote === -1 ? 'text-primary' : 'text-muted-foreground'}`}>
                      <ChevronDown className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" aria-label={`${saved ? 'Unsave' : 'Save'} caption ${
                      index + 1}`} aria-pressed={saved} onClick={() => onSave(caption.id)}
                      className="flex items-center gap-1 rounded p-2 text-xs hover:bg-primary/10">
                      <Bookmark className={`h-4 w-4 ${saved ? 'fill-primary text-primary' : ''}`} />
                      {saved ? 'Saved' : 'Save'}
                    </button>
                    <button type="button" aria-label={`Share caption ${index + 1}`}
                      onClick={() => setShare(previous => ({ id: caption.id,
                        sequence: (previous?.sequence ?? 0) + 1 }))}
                      className="flex items-center gap-1 rounded p-2 text-xs hover:bg-primary/10">
                      <Share2 className="h-4 w-4" />Share
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      {share && <ShareModal key={share.sequence} autoOpen
        shareUrl={buildCaptionShareUrl(share.id)} />}
    </article>
  );
}

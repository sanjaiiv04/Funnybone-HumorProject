type AuthStatus = { isAuthenticated: boolean; isAnonymous: boolean };
type Votes = Record<string, 1 | -1 | null>;

type FeedRequest<T extends { id: string }> = {
  loadCaptions: () => Promise<T[]>;
  loadAuth: () => Promise<AuthStatus>;
  loadVotes: (ids: string[]) => Promise<Votes>;
  loadSaved: () => Promise<Array<{ id: string }>>;
  onFeed: (captions: T[], authenticated: boolean) => void;
  onVotes: (votes: Votes) => void;
  onSaved: (ids: string[]) => void;
  onLoading: (loading: boolean) => void;
  onError: (error: unknown) => void;
};

/** Server actions may finish after a period changes. Only the active effect may publish. */
export async function loadCaptionFeed<T extends { id: string }>(
  request: FeedRequest<T>, isCurrent: () => boolean,
): Promise<void> {
  if (!isCurrent()) return;
  request.onLoading(true);
  try {
    const captions = await request.loadCaptions();
    if (!isCurrent()) return;
    const auth = await request.loadAuth();
    if (!isCurrent()) return;
    const authenticated = auth.isAuthenticated && !auth.isAnonymous;
    request.onFeed(captions, authenticated);
    if (authenticated && captions.length > 0) {
      const votes = await request.loadVotes(captions.map(caption => caption.id));
      if (!isCurrent()) return;
      request.onVotes(votes);
      const saved = await request.loadSaved();
      if (!isCurrent()) return;
      request.onSaved(saved.map(caption => caption.id));
    } else {
      request.onVotes({});
      request.onSaved([]);
    }
  } catch (error) {
    if (isCurrent()) request.onError(error);
  } finally {
    if (isCurrent()) request.onLoading(false);
  }
}

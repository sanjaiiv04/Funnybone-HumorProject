import test from 'node:test'
import assert from 'node:assert/strict'
import { mergeCaptionAndImageResults } from '../src/utils/caption-search.ts'
import { imageSearchTerms } from '../src/utils/image-search.ts'

test('one query finds image matches with unrelated captions', () => {
  const feed = [{ id: 'friend', content: 'Friends at dinner.' }]
  const images = [{ id: 'lebron', content: 'When homework is due tomorrow.', match_rank: 0 }]
  assert.deepEqual(imageSearchTerms('memes about LeBron James'), ['lebron', 'james'])
  assert.deepEqual(mergeCaptionAndImageResults(feed, 'memes about LeBron James', [], images),
    images)
})

test('direct matches rank first and duplicate captions appear once', () => {
  const direct = { id: 'direct', content: 'Friendship forever.' }
  const expanded = { id: 'expanded', content: 'My companion brought coffee.' }
  const image = { id: 'image', content: 'An unrelated caption.', match_rank: 0 }
  const relatedImage = { id: 'related', content: 'Another caption.', match_rank: 1 }
  const results = mergeCaptionAndImageResults([expanded, direct], 'friendship',
    ['companion'], [image, { ...direct, match_rank: 0 }, relatedImage])
  assert.deepEqual(results.map(item => item.id), ['direct', 'image', 'expanded', 'related'])
})

test('clearing search restores browsing and API failure still allows caption search', () => {
  const feed = [{ id: 'one', content: 'Friendship forever.' }]
  assert.equal(mergeCaptionAndImageResults(feed, '', [], [{ id: 'old', content: 'Old result' }]),
    feed)
  assert.deepEqual(mergeCaptionAndImageResults(feed, 'captions about friendship', [], []), feed)
})

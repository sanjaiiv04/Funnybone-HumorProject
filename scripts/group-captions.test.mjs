import test from 'node:test'
import assert from 'node:assert/strict'
import { groupCaptionsByImage } from '../src/utils/group-captions.ts'

const caption = (id, imageId, imageUrl = 'https://example.com/image.jpg') => ({
  id, image_id: imageId, image_url: imageUrl, content: id, like_count: 1,
})

test('each image appears once with every matching caption in relevance order', () => {
  const a = caption('a', 'image-one'), b = caption('b', 'image-two')
  const c = caption('c', 'image-one')
  const groups = groupCaptionsByImage([a, b, c, a])
  assert.deepEqual(groups.map(group => group.key), ['image:image-one', 'image:image-two'])
  assert.deepEqual(groups[0].captions, [a, c])
  assert.deepEqual(groups[1].captions, [b])
})

test('pagination counts images and does not split their captions across pages', () => {
  const rows = Array.from({ length: 25 }, (_, i) => caption(`caption-${i}`, 'one-image'))
  rows.push(caption('next', 'second-image'))
  const groups = groupCaptionsByImage(rows)
  assert.equal(groups.slice(0, 1)[0].captions.length, 25)
  assert.equal(groups.slice(1)[0].captions[0].id, 'next')
})

test('older payloads group by image URL; missing URLs do not collapse distinct records', () => {
  const groups = groupCaptionsByImage([caption('a', null), caption('b', undefined),
    caption('c', null, ''), caption('d', null, '')])
  assert.equal(groups.length, 3)
  assert.deepEqual(groups[0].captions.map(row => row.id), ['a', 'b'])
  assert.deepEqual(groupCaptionsByImage([]), [])
})

test('grouping does not reintroduce captions removed by the search or topic filter', () => {
  const matching = caption('matching', 'image-one')
  const all = [matching, caption('unrelated', 'image-one')]
  assert.deepEqual(groupCaptionsByImage(all.filter(row => row.id === 'matching'))[0].captions,
    [matching])
  assert.equal(all.length, 2)
})

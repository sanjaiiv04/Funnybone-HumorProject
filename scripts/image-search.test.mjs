import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchImageSearch, imageSearchTerms, imageQueryVariants,
  imageSearchFilter, periodStart } from '../src/utils/image-search.ts'
import { createQueryInterpreter } from '../src/utils/query-context.ts'

function client(responses) {
  const calls = []
  return { calls, from(table) {
    const call = { table, operations: [] }; calls.push(call)
    const builder = {}
    for (const op of ['select', 'eq', 'or', 'order', 'limit', 'in', 'gte']) {
      builder[op] = (...args) => { call.operations.push([op, ...args]); return builder }
    }
    builder.then = (resolve, reject) => Promise.resolve(responses.shift()).then(resolve, reject)
    return builder
  } }
}
const caption = (id, imageId, content) => ({ id, image_id: imageId, content,
  like_count: 0, created_datetime_utc: '2026-11-30T12:00:00Z',
  images: { url: 'https://example.com/image.jpg', is_common_use: true, is_public: true } })

test('image queries normalize introductory wording and cannot inject filter syntax', () => {
  assert.deepEqual(imageSearchTerms('Show me memes with LeBron James!'), ['lebron', 'james'])
  assert.deepEqual(imageSearchTerms('images of a confused man'), ['confused', 'man'])
  assert.deepEqual(imageSearchTerms('memes'), [])
  const filter = imageSearchFilter(imageSearchTerms('LeBron),is_public.eq.false'))
  assert.ok(!filter.includes('is_public.eq.false'))
  assert.ok(filter.includes('celebrity_recognition.ilike.%lebron%'))
  assert.ok(!filter.includes('content.ilike'))
  assert.deepEqual(imageQueryVariants('library', ['library', 'libraries']),
    [['library'], ['libraries']])
  assert.deepEqual(imageQueryVariants('without basketball', ['basketball']),
    [['without', 'basketball']])
})

test('image matches ignore caption text and enforce visibility', async () => {
  const db = client([{ data: [{ id: 'lebron-image' }], error: null },
    { data: [caption('c1', 'lebron-image', 'When the homework is due tomorrow')], error: null }])
  const results = await fetchImageSearch(db, 'LeBron James', [], 'all')
  assert.equal(results[0].content, 'When the homework is due tomorrow')
  assert.equal(results[0].like_count, 0)
  assert.ok(db.calls[0].operations.some(op => op[0] === 'eq' && op[1] === 'is_public' && op[2]))
  assert.ok(db.calls[1].operations.some(op => op[0] === 'eq' && op[1] === 'is_public' && op[2]))
  assert.ok(db.calls[1].operations.some(op => op[0] === 'eq' && op[1] === 'images.is_public'))
  assert.ok(db.calls[1].operations.some(op => op[0] === 'in' && op[2][0] === 'lebron-image'))
  assert.ok(!JSON.stringify(db.calls).includes('content.ilike'))
})

test('no matching image never falls back to caption-text matches', async () => {
  const db = client([{ data: [], error: null }])
  assert.deepEqual(await fetchImageSearch(db, 'LeBron', [], 'all'), [])
  assert.equal(db.calls.length, 1)
  const empty = client([])
  assert.deepEqual(await fetchImageSearch(empty, 'memes', [], 'all'), [])
  assert.equal(empty.calls.length, 0)
})

test('direct matches rank first; expansions deduplicate and respect dates', async () => {
  const db = client([{ data: [{ id: 'direct' }], error: null },
    { data: [{ id: 'direct' }, { id: 'expanded' }], error: null },
    { data: [caption('c1', 'direct', 'Unrelated')], error: null },
    { data: [caption('c2', 'expanded', 'Also unrelated')], error: null }])
  const results = await fetchImageSearch(db, 'library', ['books'], 'week')
  assert.deepEqual(results.map(row => row.id), ['c1', 'c2'])
  assert.deepEqual(db.calls[3].operations.find(op => op[0] === 'in')[2], ['expanded'])
  assert.ok(db.calls[2].operations.some(op => op[0] === 'gte'))
  assert.equal(periodStart('all'), null)
  assert.equal(periodStart('week', new Date('2026-11-30T00:00:00Z')), '2026-11-23T00:00:00.000Z')
})

test('database failures are errors rather than misleading empty results', async () => {
  await assert.rejects(fetchImageSearch(client([{ data: null, error: {} }]),
    'library', [], 'all'), /unavailable/)
  await assert.rejects(fetchImageSearch(client([{ data: [{ id: 'i1' }], error: null },
    { data: null, error: {} }]), 'library', [], 'all'), /unavailable/)
})

test('image and caption interpretations have separate caches and visual instructions', async () => {
  const interpret = createQueryInterpreter()
  let calls = 0
  const request = async (_, options) => {
    calls++
    if (calls === 2) assert.match(JSON.parse(options.body).messages[0].content,
      /Search image descriptions and recognized people/)
    return Response.json({ choices: [{ message: { content: '{"queries":["library"]}' } }] })
  }
  await interpret('library', 'key', request, 100000, 'captions')
  await interpret('library', 'key', request, 100000, 'images')
  await interpret('library', 'key', request, 100000, 'images')
  assert.equal(calls, 2)
})

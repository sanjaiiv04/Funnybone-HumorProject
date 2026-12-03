import test from 'node:test'
import assert from 'node:assert/strict'
import { loadCaptionFeed } from '../src/utils/load-caption-feed.ts'

function deferred() {
  let resolve, reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

function fixture() {
  const events = []
  const request = {
    loadCaptions: async () => [{ id: 'caption' }],
    loadAuth: async () => ({ isAuthenticated: true, isAnonymous: false }),
    loadVotes: async () => ({ caption: 1 }),
    loadSaved: async () => [{ id: 'saved' }],
    onFeed: (captions, auth) => events.push(['feed', captions, auth]),
    onVotes: votes => events.push(['votes', votes]),
    onSaved: ids => events.push(['saved', ids]),
    onLoading: value => events.push(['loading', value]),
    onError: error => events.push(['error', error.message]),
  }
  return { events, request }
}

test('a stale feed cannot replace the latest period or clear its loading state', async () => {
  const slow = deferred(), latest = deferred()
  const view = fixture()
  let period = 'week'
  const old = loadCaptionFeed({ ...view.request, loadCaptions: () => slow.promise },
    () => period === 'week')
  period = 'all'
  const current = loadCaptionFeed({ ...view.request, loadCaptions: () => latest.promise },
    () => period === 'all')
  slow.resolve([{ id: 'old-week' }]); await old
  assert.deepEqual(view.events, [['loading', true], ['loading', true]])
  latest.resolve([{ id: 'new-all' }]); await current
  assert.deepEqual(view.events.filter(event => event[0] === 'feed'),
    [['feed', [{ id: 'new-all' }], true]])
  assert.deepEqual(view.events.at(-1), ['loading', false])
})

test('stale failures cannot show errors after a newer request succeeds', async () => {
  const slow = deferred(), view = fixture()
  let active = true
  const old = loadCaptionFeed({ ...view.request, loadCaptions: () => slow.promise }, () => active)
  active = false
  await loadCaptionFeed(view.request, () => true)
  const completed = [...view.events]
  slow.reject(new Error('Old request failed')); await old
  assert.deepEqual(view.events, completed)
})

test('period changes discard pending auth, vote and saved-caption responses', async () => {
  for (const stage of ['loadAuth', 'loadVotes', 'loadSaved']) {
    const gate = deferred(), reached = deferred(), view = fixture()
    let active = true
    const work = loadCaptionFeed({ ...view.request, [stage]: () => {
      reached.resolve(); return gate.promise
    } }, () => active)
    await reached.promise
    active = false
    const before = [...view.events]
    gate.resolve(stage === 'loadAuth' ? { isAuthenticated: true, isAnonymous: false } :
      stage === 'loadVotes' ? { stale: 1 } : [{ id: 'stale' }])
    await work
    assert.deepEqual(view.events, before, `No stale writes after ${stage}`)
  }
})

test('unmount ignores late results; current failures stop loading and show errors', async () => {
  const gate = deferred(), view = fixture()
  let mounted = true
  const work = loadCaptionFeed({ ...view.request, loadCaptions: () => gate.promise }, () => mounted)
  mounted = false; gate.resolve([]); await work
  assert.deepEqual(view.events, [['loading', true]])
  const failure = fixture()
  await loadCaptionFeed({ ...failure.request,
    loadCaptions: async () => { throw new Error('Current failure') } }, () => true)
  assert.deepEqual(failure.events,
    [['loading', true], ['error', 'Current failure'], ['loading', false]])
})

test('current authenticated and logged-out feeds retain their normal behavior', async () => {
  const signedIn = fixture()
  await loadCaptionFeed(signedIn.request, () => true)
  assert.deepEqual(signedIn.events, [['loading', true],
    ['feed', [{ id: 'caption' }], true], ['votes', { caption: 1 }],
    ['saved', ['saved']], ['loading', false]])
  const guest = fixture()
  await loadCaptionFeed({ ...guest.request,
    loadAuth: async () => ({ isAuthenticated: true, isAnonymous: true }) }, () => true)
  assert.deepEqual(guest.events, [['loading', true],
    ['feed', [{ id: 'caption' }], false], ['votes', {}], ['saved', []], ['loading', false]])
})


test('older success cannot overwrite the latest finished feed', async () => {
  const gate = deferred(), view = fixture()
  let active = true
  const old = loadCaptionFeed({ ...view.request, loadCaptions: () => gate.promise }, () => active)
  active = false
  await loadCaptionFeed(view.request, () => true)
  const completed = [...view.events]
  gate.resolve([{ id: 'stale-week' }]); await old
  assert.deepEqual(view.events, completed)
})

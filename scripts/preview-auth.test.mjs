import test from 'node:test'
import assert from 'node:assert/strict'
import { getAuthReturnUrl } from '../src/utils/auth-redirect.ts'
import { getSiteBaseUrl, buildCaptionShareUrl } from '../src/utils/site-url.ts'

const preview = 'https://funnybone-ajnn82lpu-humor-project5.vercel.app'

test('sign-in and password recovery stay on the deployment receiving the callback', () => {
  for (const origin of [preview, 'https://funnybone-sv2851.vercel.app',
    'http://localhost:3000', 'http://localhost:3001']) {
    const callback = `${origin}/auth/callback?code=example`
    assert.equal(getAuthReturnUrl(callback), `${origin}/`)
    assert.equal(getAuthReturnUrl(callback, '/new/reset-password'), `${origin}/new/reset-password`)
    assert.equal(getAuthReturnUrl(callback, '/top-100/all-time?q=lebron'),
      `${origin}/top-100/all-time?q=lebron`)
  }
})

test('return paths cannot redirect a signed-in user to another site', () => {
  for (const path of ['https://evil.example', '//evil.example', '/\\evil.example',
    'javascript:alert(1)', 'data:text/html,hello', 'not-an-app-path']) {
    assert.equal(getAuthReturnUrl(`${preview}/auth/callback`, path), `${preview}/`)
  }
})

test('share links use the open preview even when the configured base URL is production', () => {
  const previousBase = process.env.NEXT_PUBLIC_BASE_URL
  const previousWindow = globalThis.window
  try {
    process.env.NEXT_PUBLIC_BASE_URL = 'https://funnybone-sv2851.vercel.app/'
    globalThis.window = { location: { origin: preview } }
    assert.equal(getSiteBaseUrl(), preview)
    assert.equal(buildCaptionShareUrl('caption-123'), `${preview}/caption/caption-123`)
    delete globalThis.window
    assert.equal(getSiteBaseUrl(), 'https://funnybone-sv2851.vercel.app')
  } finally {
    if (previousBase === undefined) delete process.env.NEXT_PUBLIC_BASE_URL
    else process.env.NEXT_PUBLIC_BASE_URL = previousBase
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  }
})

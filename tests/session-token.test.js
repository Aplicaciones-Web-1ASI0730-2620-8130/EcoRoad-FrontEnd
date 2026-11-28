import test from 'node:test'
import assert from 'node:assert/strict'
import { isExpiredJwt } from '../src/iam/application/session-token.js'

const tokenWithExpiry = (exp) => `header.${btoa(JSON.stringify({ exp }))}.signature`

test('client discards expired or malformed JWTs before making API requests', () => {
  const now = Date.parse('2026-11-27T12:00:00Z')
  assert.equal(isExpiredJwt(tokenWithExpiry(now / 1000 + 60), now), false)
  assert.equal(isExpiredJwt(tokenWithExpiry(now / 1000), now), true)
  assert.equal(isExpiredJwt('invalid', now), true)
  assert.equal(isExpiredJwt('header.' + btoa('{}') + '.signature', now), true)
})

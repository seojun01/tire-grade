import assert from 'node:assert/strict'
import test from 'node:test'
import { ageDays, isStale } from '../src/lib/fresh.js'

test('두 주가 넘은 자료만 오래됐다고 한다', () => {
  assert.equal(ageDays('2026-12-27', '2027-01-04'), 8)
  assert.equal(isStale('2026-12-27', '2027-01-10'), false)
  assert.equal(isStale('2026-12-27', '2027-01-11'), true)
})

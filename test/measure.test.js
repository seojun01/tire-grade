import assert from 'node:assert/strict'
import test from 'node:test'
import { median3, pxPerMm, verdict, zone } from '../src/lib/measure.js'

test('카드 폭으로 1mm의 픽셀 수를 구한다', () => {
  assert.equal(pxPerMm(428), 5)
})

test('세 값의 가운데 값을 고르고 잰 순서는 그대로 둔다', () => {
  const trials = [2.9, 4.1, 3.8]
  assert.equal(median3(trials), 3.8)
  assert.deepEqual(trials, [2.9, 4.1, 3.8])
  assert.equal(median3([10.2, 9.1, 2]), 9.1)
})

test('0.1mm로 반올림한 뒤 구간을 정한다', () => {
  const cases = [
    [0, 'replace'], [1.0, 'replace'], [1.04, 'replace'], [1.1, 'check'], [2.1, 'check'], [2.2, 'caution'], [2.3, 'caution'],
    [2.4, 'caution'], [2.5, 'check'], [3.5, 'check'], [3.54, 'check'], [3.6, 'ok'], [12, 'ok'],
  ]
  for (const [mm, z] of cases) assert.equal(zone(mm), z, `${mm}`)
})

test('확인 필요 안내는 2.1mm 이하에서만 교체 가능성을 덧붙인다', () => {
  const check = '확인 필요. 100원 동전으로 다시 보거나 장착점에서 확인하세요'
  assert.equal(verdict(2.5).text, check)
  assert.equal(verdict(2.1).text, `${check}. 교체할 때가 됐을 수 있습니다`)
})

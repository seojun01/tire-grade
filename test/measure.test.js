import assert from 'node:assert/strict'
import test from 'node:test'
import { judge, median3, pxPerMm, startCardWidth, verdict, zone } from '../src/lib/measure.js'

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

test('세 값이 비슷하면 가운데 값으로 판정한다', () => {
  assert.deepEqual(judge([2.6, 2.5, 2.7]), { ...verdict(2.6), mm: 2.6, low: '' })
  assert.equal(judge([4.0, 4.9, 4.5]).zone, 'ok') // 차이 0.9
  assert.equal(judge([3.6, 3.5, 4.4]).mm, 3.6)
})

test('가장 낮은 값이 더 나쁜 구간이면 판정은 두고 그 값을 알려준다', () => {
  const found = judge([2.7, 3.6, 3.6])
  assert.deepEqual([found.zone, found.mm], ['ok', 3.6])
  assert.equal(found.low, '가장 낮은 값 2.7mm는 확인 필요 구간입니다. 그 자리를 다시 확인하세요.')
  assert.match(judge([2.6, 2.0, 2.3]).low, /^가장 낮은 값 2\.0mm는 확인 필요 구간/)
  assert.match(judge([2.5, 2.4, 2.6]).low, /^가장 낮은 값 2\.4mm는 주의 구간/)
  for (const trials of [[3.6, 3.7, 4.4], [2.2, 2.4, 3.0], [0.4, 0.9, 5]]) assert.equal(judge(trials).low, '', `${trials}`)
})

test('세 값이 1.0mm 이상 벌어지면 여유나 주의 대신 다시 재게 한다', () => {
  for (const trials of [[5, 5, 1], [4.1, 5.1, 4.5], [2.3, 1.3, 2.3], [3, 3, 1]]) {
    assert.equal(judge(trials).zone, 'again', `${trials}`)
    assert.equal(judge(trials).mm, null)
  }
  assert.match(judge([5, 1, 5]).text, /가장 낮은 값 1\.0mm는 교체 구간/)
  assert.match(judge([5, 2, 5]).text, /가장 낮은 값 2\.0mm는 확인 필요 구간/)
  assert.match(judge([5, 2.3, 5]).text, /가장 낮은 값 2\.3mm는 주의 구간/)
  assert.doesNotMatch(judge([6, 5, 7]).text, /가장 낮은 값/)
})

test('가운데 값이 교체 구간이면 벌어져도 교체다', () => {
  assert.equal(judge([0.8, 1.0, 5.0]).zone, 'replace')
})

test('카드 틀은 좁은 터치 화면에서만 폰 크기로 시작한다', () => {
  assert.equal(startCardWidth(390, true), 470)
  assert.equal(startCardWidth(320, true), 386)
  assert.equal(startCardWidth(390, false), 300)
  assert.equal(startCardWidth(1280, true), 300)
})

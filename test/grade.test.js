import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { compareSize, groupRows, headline, inquiry, NO_CODE, parseSize, productCodes, rangeText, sizeSlug, sortRows } from '../src/lib/grade.js'
import { genrankUrl } from '../src/site.js'

const tires = JSON.parse(readFileSync(new URL('./fixtures/tires.json', import.meta.url)))
const row = (name, wet, fuel, mentions4w = 0) => ({ name, wet: [1, wet], fuel: [1, fuel], mentions4w })
const names = (rows) => rows.map((r) => r.name)

test('규격 글자를 읽는다', () => {
  assert.equal(parseSize('225/55 r17'), '225/55R17')
  assert.equal(parseSize('2255517'), '225/55R17')
  assert.equal(parseSize('225/40ZR18'), '225/40R18')
  assert.equal(parseSize('abc'), null)
  assert.equal(parseSize('225/55R170'), null)
  assert.equal(sizeSlug('235/65R17'), '235-65-17')
})

test('등급 범위를 쓴다', () => {
  assert.equal(rangeText('빗길', [2, 4]), '빗길 2~4등급')
  assert.equal(rangeText('연비', [3, 3]), '연비 3등급')
})

test('한 규격의 타이어만 좋은 등급과 나쁜 등급으로 모은다', () => {
  const rows = compareSize(tires, '235/65R17')
  const gtx = rows.find((r) => r.name.includes('로디안 GTX'))
  assert.equal(rows.length, 23)
  assert.deepEqual(gtx.wet, [2, 4])
  assert.deepEqual(gtx.fuel, [1, 3])
  assert.equal(gtx.labels.length, 5)
  assert.deepEqual(compareSize(tires, '999/99R99'), [])
})

test('요약은 나쁜 등급으로 센다', () => {
  assert.equal(headline('225/55R17', compareSize(tires, '225/55R17')), '225/55R17에서 AI 추천 타이어 35종, 빗길 1등급은 5종')
  assert.equal(headline('225/55R17', [row('갈림', 2, 1)]), '225/55R17에서 AI 추천 타이어 1종, 빗길 1등급은 0종')
})

test('성향마다 나쁜 등급으로 정렬한다', () => {
  assert.deepEqual(names(sortRows([row('A', 1, 4), row('B', 2, 2)], 'balance')), ['B', 'A'])
  assert.deepEqual(names(sortRows([row('A', 3, 3), row('B', 3, 1), row('C', 3, 1, 5)], 'balance')), ['C', 'B', 'A'])
  const rows = [row('A', 2, 1), row('B', 1, 3), row('C', 1, 2), row('D', 1, 2, 9)]
  assert.deepEqual(names(sortRows(rows, 'wet')), ['D', 'C', 'B', 'A'])
  assert.deepEqual(names(sortRows(rows, 'fuel')), ['A', 'D', 'C', 'B'])
  assert.deepEqual(names(rows), ['A', 'B', 'C', 'D'])
})

test('네 묶음으로 나누고 빈 묶음도 남긴다', () => {
  const rows = [row('A', 1, 4), row('B', 2, 2)]
  const summary = (mode) => groupRows(rows, mode).map((g) => [g.title, names(g.rows).join()])
  assert.deepEqual(summary('wet'), [['빗길 1등급', 'A'], ['빗길 2등급', 'B'], ['빗길 3등급', ''], ['빗길 4등급', '']])
  assert.deepEqual(summary('fuel')[3], ['연비 4등급', 'A'])
  assert.deepEqual(summary('balance'), [
    ['두 등급 모두 1등급', ''],
    ['두 등급 모두 2등급 이상', 'B'],
    ['두 등급 모두 3등급 이상', ''],
    ['4등급이 하나라도 있음', 'A'],
  ])
})

test('문의 문구를 만든다', () => {
  assert.equal(
    inquiry({ front: '225/55R17' }, 'OOO'),
    '225/55R17 OOO 4짝 문의드립니다. 하중지수와 상품코드, 라벨의 연비·빗길 등급이 어떻게 되나요? 최근 6개월 이내 DOT 재고와 공임·얼라인먼트 포함 총액도 부탁드립니다',
  )
  assert.match(inquiry({ front: '245/45R19', rear: '275/40R19' }, 'OOO'), /^앞 2짝 245\/45R19, 뒤 2짝 275\/40R19 OOO 문의드립니다\. /)
})

test('확인 안 된 GenRank 주소는 질문 페이지로 잇는다', () => {
  assert.equal(genrankUrl('question', 'tires-winter-driving-ko'), 'https://www.genrank.com/ko-kr/q/tires-winter-driving-ko')
  assert.equal(genrankUrl('tire', '넥센타이어-로디안-gtx'), 'https://www.genrank.com/ko-kr/q/car-tires-ko')
})

test('쉼표로 이어진 상품코드를 나누고, 없으면 없다고 쓴다', () => {
  assert.deepEqual(productCodes({ code: '19192, 17570,16581 ,' }), ['19192', '17570', '16581'])
  assert.deepEqual(productCodes({ code: ' ' }), [NO_CODE])
  assert.equal(NO_CODE, '상품코드 표기 없음')
})

test('toSorted가 없는 브라우저에서도 정렬한다', (t) => {
  const { toSorted } = Array.prototype
  t.after(() => { Array.prototype.toSorted = toSorted })
  delete Array.prototype.toSorted
  assert.deepEqual(names(sortRows([row('A', 2, 1), row('B', 1, 1)], 'wet')), ['B', 'A'])
})

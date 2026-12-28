import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { compareSize, headline, inquiry, NO_CODE, parseSize, productCodes, rangeText, sizeSlug, sortRows, wetCounts, splitName } from '../src/lib/grade.js'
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

test('나쁜 등급으로 빗길, 연비, 언급 순서로 정렬한다', () => {
  const rows = [row('A', 2, 1), row('B', 1, 3), row('C', 1, 2), row('D', 1, 2, 9)]
  assert.deepEqual(names(sortRows(rows)), ['D', 'C', 'B', 'A'])
  assert.deepEqual(names(rows), ['A', 'B', 'C', 'D'])
})

test('빗길 등급마다 나쁜 등급으로 센다', () => {
  assert.deepEqual(wetCounts([row('A', 1, 4), row('B', 4, 2), row('C', 4, 1)]), [1, 0, 0, 2])
  assert.deepEqual(wetCounts([]), [0, 0, 0, 0])
})

test('문의 문구를 만든다', () => {
  assert.equal(
    inquiry({ front: '225/55R17' }, 'OOO'),
    '225/55R17 OOO 4짝 문의드립니다. 하중지수와 상품코드, 라벨의 연비·빗길 등급이 어떻게 되나요? 최근 6개월 이내 DOT 재고와 공임·얼라인먼트 포함 총액도 부탁드립니다',
  )
  assert.match(inquiry({ front: '245/45R19', rear: '275/40R19' }, 'OOO'), /^앞 2짝 245\/45R19, 뒤 2짝 275\/40R19 OOO 문의드립니다\. /)
})

test('GenRank 질문 페이지로 잇고, 질문을 정하지 않으면 대표 질문을 쓴다', () => {
  assert.equal(genrankUrl('tires-winter-driving-ko'), 'https://www.genrank.com/ko-kr/q/tires-winter-driving-ko')
  assert.equal(genrankUrl(), 'https://www.genrank.com/ko-kr/q/car-tires-ko')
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
  assert.deepEqual(names(sortRows([row('A', 2, 1), row('B', 1, 1)])), ['B', 'A'])
})

test('이름을 브랜드, 모델, 괄호로 나누고 다시 이으면 원래 이름이다', () => {
  assert.deepEqual(splitName('콘티넨탈 프리미엄 콘택트 6 (PC6)'), { brand: '콘티넨탈', model: '프리미엄 콘택트 6', note: '(PC6)' })
  assert.deepEqual(splitName('금호타이어 솔루스 TA21'), { brand: '금호타이어', model: '솔루스 TA21', note: '' })
  assert.deepEqual(splitName('파일럿 스포츠 5 (Pilot Sport 5)'), { brand: '', model: '파일럿 스포츠 5', note: '(Pilot Sport 5)' })
  assert.deepEqual(splitName('마제스티9'), { brand: '', model: '마제스티9', note: '' })
})

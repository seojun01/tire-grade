import assert from 'node:assert/strict'
import test from 'node:test'
import { splitBranch, splitShops } from '../src/lib/shops.js'

const split = (...names) => {
  const { stores, services } = splitShops(names.map((name) => ({ name })))
  return [stores, services].map((list) => list.map((s) => s.name))
}

test('장착점이 아닌 이름을 장착점과 나누고 순서를 지킨다', () => {
  assert.deepEqual(split('타이어픽', '알엠모터스', '네이버 예약', '티스테이션'), [['알엠모터스', '티스테이션'], ['타이어픽', '네이버 예약']])
  const others = ['창원사랑상품권', '펀더풀', '오늘의가입', '파주 타이어 가이드']
  assert.deepEqual(split(...others), [[], others])
})

test('이름이 정확히 같을 때만 나눈다', () => {
  const stores = ['더타이어샵 다나와타이어', '타이어픽 하남 스타필드점', '공임나라', '스피드메이트', '타이어프로', '타이어뱅크', '처음 보는 이름']
  assert.deepEqual(split(...stores), [stores, []])
})

test('지점 이름이 따로 있을 때만 나눈다', () => {
  assert.deepEqual(splitBranch('티스테이션 남춘천역점'), { brand: '티스테이션', branch: '남춘천역점' })
  for (const name of ['알엠모터스', '타이어프로춘천점', '춘천타이어 (퇴계동)']) assert.deepEqual(splitBranch(name), { brand: '', branch: name })
})

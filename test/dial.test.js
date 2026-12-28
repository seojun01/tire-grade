import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { changeSize, nextChoices, pickHero, releaseIndex } from '../src/scripts/dial.js'

const tires = JSON.parse(readFileSync(new URL('./fixtures/tires.json', import.meta.url)))
const tire = (name, mentions4w, bySize) => ({
  name,
  mentions4w,
  labels: Object.entries(bySize).flatMap(([size, wets]) => wets.map((wet) => ({ size, wet, fuel: 2 }))),
})

test('추천이 가장 많은 갈린 타이어를 첫 화면에 고른다', () => {
  const hero = pickHero(tires)
  assert.equal(hero.tire.name, '넥센타이어 로디안 GTX')
  assert.equal(hero.size, '235/65R17')
  assert.equal(hero.labels.length, 5)
})

test('크기는 등급 수, 라벨 수, 작은 인치 순으로 고른다', () => {
  const size = (bySize) => pickHero([tire('가', 1, bySize)]).size
  assert.equal(size({ '205/55R16': [1, 2, 3, 3, 3], '225/45R18': [1, 2, 3, 4] }), '225/45R18')
  assert.equal(size({ '205/55R16': [1, 2, 3], '225/45R18': [1, 2, 3, 3] }), '225/45R18')
  assert.equal(size({ '225/45R18': [1, 2, 3], '235/65R17': [2, 3, 4] }), '235/65R17')
})

test('셋 이상 갈린 타이어가 먼저이고, 없으면 둘로 갈린 타이어를 쓴다', () => {
  const two = tire('둘', 9, { '205/55R16': [2, 3] })
  const three = tire('셋', 1, { '205/55R16': [2, 3, 4] })
  assert.equal(pickHero([two, three]).tire.name, '셋')
  assert.equal(pickHero([two]).tire.name, '둘')
})

test('갈린 타이어가 없으면 고르지 않는다', () => {
  const tiresWithoutSplit = tires.map((t) => ({ ...t, labels: t.labels.slice(0, 1) }))
  assert.equal(pickHero(tiresWithoutSplit), null)
  assert.equal(pickHero([]), null)
})

test('앞 항목에 맞는 값만 작은 순으로 고르게 한다', () => {
  assert.deepEqual(nextChoices(['225/55R17', '225/45R18'], { width: 225, aspect: 55 }).rims, [17])
  assert.deepEqual(nextChoices(['225/55R17', '225/45R18', '205/60R16', '225/55R16'], { width: 225, aspect: 55 }), {
    widths: [205, 225],
    aspects: [45, 55],
    rims: [16, 17],
  })
})

test('앞 항목을 바꾸면 뒤 항목을 가장 가까운 값으로 옮긴다', () => {
  const sizes = ['225/55R17', '245/40R19', '245/50R18', '245/50R20']
  const from = { width: 225, aspect: 55, rim: 17 }
  assert.deepEqual(changeSize(sizes, from, 'width', 245), { width: 245, aspect: 50, rim: 18 })
  assert.deepEqual(changeSize(sizes, { width: 245, aspect: 50, rim: 20 }, 'aspect', 40), { width: 245, aspect: 40, rim: 19 })
  assert.deepEqual(changeSize(sizes, { width: 245, aspect: 50, rim: 18 }, 'rim', 20), { width: 245, aspect: 50, rim: 20 })
})

test('손을 떼면 멈출 값을 정한다', () => {
  const release = (pos, speed, cancelled = false) => releaseIndex({ pos, speed, cancelled, settled: 3, last: 9 })
  assert.equal(release(5.4, 0), 5)
  assert.equal(release(5.4, 1), 5) // 느리면 가까운 값
  assert.equal(release(5.4, 10), 8) // 빠르면 더 굴러간다
  assert.equal(release(5.4, -10), 3)
  assert.equal(release(8, 40), 9)
  assert.equal(release(1, -40), 0)
  assert.equal(release(-0.3, 10), 0) // 끝에서 당긴 것은 끝으로 돌아온다
  assert.equal(release(9.3, -10), 9)
  assert.equal(release(5.4, 10, true), 3) // 페이지 스크롤로 넘어가면 원래 값
  assert.equal(release(5.4, 0, true), 3)
})

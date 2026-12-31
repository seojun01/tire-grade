import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { changeSize, freshText, nextChoices, pickHero, savedSize, treadPaths } from '../src/scripts/dial.js'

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

test('다시 오면 수첩의 규격, 없으면 지난번에 고른 규격에서 시작한다', () => {
  const storage = (values) => ({ getItem: (key) => values[key] ?? null, setItem() {}, removeItem() {} })
  assert.equal(savedSize(storage({ 'last-size': '225/55R17' })), '225/55R17')
  assert.equal(savedSize(storage({ 'last-size': '225/55R17', 'tire-notebook-v1': '{"size":"235/65R17"}' })), '235/65R17')
  assert.equal(savedSize(storage({ 'last-size': '깨진 값' })), null)
  assert.equal(savedSize(storage({})), null)
  assert.equal(savedSize(undefined), null)
})

test('새로 추천된 타이어가 없으면 없다고 말한다', () => {
  assert.match(freshText('225/55R17', 0, '12월 27일'), /없습니다/)
  assert.match(freshText('225/55R17', 2, '12월 27일'), /2종/)
})

test('타이어 홈에는 등급마다 타이어 수만큼 칸이 있고 그림 안에 있다', () => {
  for (const counts of [[1, 5, 6, 11], [0, 0, 1, 0], [7, 7, 28, 9]]) {
    const [, ...grades] = treadPaths(counts)
    assert.deepEqual(grades.map((d) => d.split('Z').length - 1), counts)
    const points = [...grades.join('').matchAll(/[ML]([\d.]+) ([\d.]+)/g)].flatMap(([, x, y]) => [Number(x), Number(y)])
    assert.ok(points.every((n) => n >= 4 && n <= 396))
  }
})

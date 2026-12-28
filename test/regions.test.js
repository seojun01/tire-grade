import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { groupPins, groupRegions, pinAt, sketch, stationLabels } from '../src/lib/regions.js'

const data = (name) => JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url), 'utf8'))
const [map, places, shops, streets] = ['map', 'places', 'shops', 'streets'].map(data)

test('모든 지역이 한 묶음에만 들고, 약도에 없는 지역도 빠지지 않는다', () => {
  const ids = (list) => groupRegions(map, list).flatMap((g) => g.regions.map((r) => r.region)).sort()
  assert.deepEqual(ids(shops), shops.map((s) => s.region).sort())
  const fresh = { region: 'new-town', regionName: '새 지역' }
  assert.deepEqual(groupRegions(map, [...shops, fresh]).at(-1).regions, [fresh])
  assert.equal(sketch(map, 'new-town', shops), null)
})

test('약도의 점은 칸 안에 있고 지금 지역의 이름은 늘 보인다', () => {
  for (const { region } of shops.filter((s) => map.places[s.region])) {
    const { dots, width, height } = sketch(map, region, shops)
    assert.ok(dots.every((d) => d.x > 0 && d.x < width && d.y > 0 && d.y < height), region)
    assert.ok(dots[0].here && dots[0].label, region)
  }
})

test('위도와 경도를 약도의 자리로 바꾸고 밖이면 뺀다', () => {
  const street = { lat: 37, lon: 127, scale: 35 }
  assert.deepEqual(pinAt(street, { lat: 37, lon: 127 }), { x: 175, y: 140 })
  assert.deepEqual(pinAt(street, { lat: 37 + 1 / 111.3, lon: 127 }), { x: 175, y: 105 }) // 북쪽 1km는 위로 35
  assert.equal(pinAt(street, { lat: 37.1, lon: 127 }), null)
})

test('찾은 장착점은 대부분 약도 안에 있다', () => {
  const inside = Object.entries(places).flatMap(([region, found]) => Object.values(found).map((p) => Boolean(streets[region] && pinAt(streets[region], p))))
  assert.ok(inside.filter(Boolean).length >= inside.length * 0.8) // 약도 범위는 고정이라 새 가게가 벗어날 수 있다
})

test('핀을 가리는 역 이름은 뺀다', () => {
  assert.deepEqual(stationLabels([['가역', 100, 100], ['나역', 105, 102], ['다역', 200, 100]], [{ x: 210, y: 110, w: 22 }]).map((s) => s.name), ['가역'])
})

test('겹치는 핀은 번호를 모두 남기고 하나로 묶는다', () => {
  const pins = groupPins([[1, 100, 100], [2, 200, 100], [3, 108, 104], [4, 340, 100]].map(([no, x, y]) => ({ no, pin: { x, y } })))
  assert.deepEqual(pins.map((p) => p.numbers), [[1, 3], [2], [4]])
  assert.ok(pins.every((p) => p.x + p.w / 2 <= 350))
})

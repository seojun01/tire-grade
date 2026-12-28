import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { groupRegions, sketch } from '../src/lib/regions.js'

const data = (name) => JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url), 'utf8'))
const [map, shops] = ['map', 'shops'].map(data)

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

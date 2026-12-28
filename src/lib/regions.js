// 도별로 묶는다. 약도 자료(map.json)에 없는 새 지역은 맨 뒤 '그 밖의 지역'에 둔다
export function groupRegions(map, regions) {
  const of = (id) => regions.filter((r) => map.places[r.region]?.group === id)
  return [...map.groups.map((g) => ({ ...g, regions: of(g.id) })), { id: '기타', name: '그 밖의 지역', regions: of(undefined) }]
    .filter((g) => g.regions.length)
}

const shortName = (name) => name.split(' ').at(-1).replace(/(특별자치[도시]|광역시|시|구)$/, '')

const FONT = 16
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

// 한 지역이 속한 도를 width×height 칸에 맞춘 약도. 이름은 서로 겹치지 않을 때만 적는다
export function sketch(map, region, regions, { width = 350, height = 210 } = {}) {
  const here = map.places[region]
  if (!here) return null
  const near = regions.filter((r) => map.places[r.region]?.group === here.group)
    .sort((a, b) => (b.region === region) - (a.region === region))
  const range = (axis) => {
    const values = near.map((r) => map.places[r.region][axis])
    return [Math.min(...values), Math.max(...values)]
  }
  const [[left, right], [top, bottom]] = [range('x'), range('y')]
  const scale = Math.min((width - 120) / Math.max(right - left, 18), (height - 70) / Math.max(bottom - top, 10))
  const dx = width / 2 - ((left + right) / 2) * scale
  const dy = height / 2 - ((top + bottom) / 2) * scale
  const dots = near.map((r) => {
    const place = map.places[r.region]
    return { name: shortName(r.regionName), here: r.region === region, x: place.x * scale + dx, y: place.y * scale + dy }
  })
  const taken = dots.map((d) => (d.here ? { x: d.x - 12, y: d.y - 32, w: 24, h: 34 } : { x: d.x - 5, y: d.y - 5, w: 10, h: 10 }))
  for (const [i, dot] of dots.entries()) {
    const w = dot.name.length * FONT
    const gap = dot.here ? 14 : 8
    const spots = [[dot.x + gap, dot.y - FONT / 2], [dot.x - gap - w, dot.y - FONT / 2], [dot.x - w / 2, dot.y + 7], [dot.x - w / 2, dot.y - gap - FONT]]
    const boxes = spots.map(([x, y]) => ({ x, y, w, h: FONT + 2 }))
      .filter((b) => b.x >= 4 && b.x + w <= width - 4 && b.y >= 2 && b.y + b.h <= height - 2)
    const box = boxes.find((b) => !taken.some((t, j) => j !== i && overlaps(b, t))) ?? (dot.here && boxes[0]) // 지금 지역은 점을 조금 가려도 적는다
    if (!box) continue
    taken.push(box)
    dot.label = { x: box.x, y: box.y + FONT - 2 }
  }
  return { width, height, transform: `translate(${dx.toFixed(1)} ${dy.toFixed(1)}) scale(${scale.toFixed(3)})`, group: here.group, dots }
}

const MAKERS = { 'ownersmanual.hyundai.com': '현대자동차', 'ownersmanual.kia.com': '기아', 'ownersmanual.genesis.com': '제네시스' }

export function sourceName(source) {
  const { hostname, pathname } = new URL(source)
  const maker = MAKERS[hostname]
  return maker && `${maker} 취급설명서${pathname.startsWith('/full_pdf/') ? ' (PDF, 큰 파일)' : ''}`
}

const HYBRID = '하이브리드'

export const carLabel = ({ years, trim }) => [years, trim].filter(Boolean).join(' ')

// 제조사마다 차 이름을 가나다순으로 모은다
export const groupMakers = (cars) =>
  Object.entries(Object.groupBy(groupCars(cars), ({ entries }) => MAKERS[new URL(entries[0].source).hostname]))
    .map(([maker, models]) => ({ maker, models: models.sort((a, b) => a.name.localeCompare(b.name, 'ko')) }))

export const groupCars = (cars) =>
  Object.values(Object.groupBy(cars, (c) => c.slug)).map((entries) => {
    const { slug, name, question } = entries[0]
    const rims = [...new Set(entries.flatMap((e) => e.options.map((o) => o.rim)))].sort((a, b) => a - b)
    return { slug, name, question, rims, entries, hasHybrid: entries.some((e) => e.trim === HYBRID) }
  })

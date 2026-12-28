const MAKERS = { 'ownersmanual.hyundai.com': '현대자동차', 'ownersmanual.kia.com': '기아' }

export function sourceName(source) {
  const { hostname, pathname } = new URL(source)
  const maker = MAKERS[hostname]
  return maker && `${maker} 취급설명서${pathname.startsWith('/full_pdf/') ? ' (PDF, 큰 파일)' : ''}`
}

const HYBRID = '하이브리드'

export const carLabel = ({ years, trim }) => [years, trim].filter(Boolean).join(' ')

export const groupCars = (cars) =>
  Object.values(Object.groupBy(cars, (c) => c.slug)).map((entries) => {
    const { slug, name, question } = entries[0]
    const rims = [...new Set(entries.flatMap((e) => e.options.map((o) => o.rim)))].sort((a, b) => a - b)
    return { slug, name, question, rims, entries, hasHybrid: entries.some((e) => e.trim === HYBRID) }
  })

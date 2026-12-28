// 등급 짝은 [가장 좋은, 가장 나쁜]. 묶고 세고 정렬할 때는 언제나 나쁜 쪽을 쓴다.

export function parseSize(text) {
  const m = text.match(/^\s*(\d{3})\s*\/?\s*(\d{2})\s*(?:Z?R)?\s*(\d{2})\s*$/i)
  return m && `${m[1]}/${m[2]}R${m[3]}`
}

export const sizeSlug = (size) => size.replace(/[/R]/g, '-')

export const sizesOf = (tires) => [...new Set(tires.flatMap((t) => t.labels.map((l) => l.size)))]

export const NO_CODE = '상품코드 표기 없음'

// 공단 자료는 상품코드를 쉼표로 잇고 띄어쓰기가 고르지 않다
export function productCodes({ code }) {
  const codes = code.split(',').map((c) => c.trim()).filter(Boolean)
  return codes.length ? codes : [NO_CODE]
}

const range = (grades) => [Math.min(...grades), Math.max(...grades)]
export const wetRange = (labels) => range(labels.map((l) => l.wet))
export const fuelRange = (labels) => range(labels.map((l) => l.fuel))

export function compareSize(tires, size) {
  return tires.flatMap(({ slug, name, mentions4w, newThisWeek, labels: all }) => {
    const labels = all.filter((l) => l.size === size)
    if (!labels.length) return []
    return [{ slug, name, mentions4w, newThisWeek, wet: wetRange(labels), fuel: fuelRange(labels), labels }]
  })
}

// 빗길, 연비, 언급 순서. toSorted는 iOS 16 미만에 없다
export const sortRows = (rows) =>
  [...rows].sort((a, b) => a.wet[1] - b.wet[1] || a.fuel[1] - b.fuel[1] || b.mentions4w - a.mentions4w)

export const GRADES = [1, 2, 3, 4]
export const wetCounts = (rows) => GRADES.map((g) => rows.filter((r) => r.wet[1] === g).length)

export const rangeText = (kind, [best, worst]) => `${kind} ${best === worst ? best : `${best}~${worst}`}등급`

export const headline = (size, rows) =>
  `${size}에서 AI 추천 타이어 ${rows.length}종, 빗길 1등급은 ${rows.filter((r) => r.wet[1] === 1).length}종`

export function inquiry({ front, rear }, name) {
  const order = rear ? `앞 2짝 ${front}, 뒤 2짝 ${rear} ${name}` : `${front} ${name} 4짝`
  return `${order} 문의드립니다. 하중지수와 상품코드, 라벨의 연비·빗길 등급이 어떻게 되나요? 최근 6개월 이내 DOT 재고와 공임·얼라인먼트 포함 총액도 부탁드립니다`
}

// 끝의 짧은 숫자만 다음 줄로 떨어지지 않게 묶고, 긴 이름은 낱말 사이에서 끊는다
export const bindName = (name) => name.replace(/ (?=\S{1,2}$)/, '\u00a0').replace('크로스클라이밋', '크로스\u200b클라이밋')

// 카드에서 모델명을 크게 쓰려고 이름을 나눈다. 모르는 브랜드는 나누지 않는다
const BRANDS = /^(한국타이어|한국|넥센타이어|넥센|금호타이어|금호|미쉐린|콘티넨탈|굿이어|피렐리|브리지스톤|사일룬|그린트랙|파이어스톤|노키안|요코하마|던롭|토요|Michelin|Hankook|Pirelli|BFGoodrich|Bridgestone|Continental|Goodyear|Kumho|Nexen|Nokian)\s+(?=\S)/i

export function splitName(name) {
  const [, brand = ''] = name.match(BRANDS) ?? []
  const [, model, note = ''] = name.slice(brand.length).trim().match(/^(.+?)(?:\s+(\(.+\)))?$/)
  return { brand, model, note }
}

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

const SORT_KEYS = {
  wet: ({ wet, fuel }) => [wet[1], fuel[1]],
  fuel: ({ wet, fuel }) => [fuel[1], wet[1]],
  balance: ({ wet, fuel }) => [Math.max(wet[1], fuel[1]), wet[1] + fuel[1]],
}

export function sortRows(rows, mode) {
  const keys = SORT_KEYS[mode]
  // toSorted는 iOS 16 미만에 없다
  return [...rows].sort((a, b) => {
    const [a1, a2] = keys(a)
    const [b1, b2] = keys(b)
    return a1 - b1 || a2 - b2 || b.mentions4w - a.mentions4w
  })
}

const GROUP_TITLES = {
  wet: (grade) => rangeText('빗길', [grade, grade]),
  fuel: (grade) => rangeText('연비', [grade, grade]),
  balance: (grade) => ['두 등급 모두 1등급', '두 등급 모두 2등급 이상', '두 등급 모두 3등급 이상', '4등급이 하나라도 있음'][grade - 1],
}

export function groupRows(rows, mode) {
  const sorted = sortRows(rows, mode)
  return [1, 2, 3, 4].map((grade) => ({
    grade,
    title: GROUP_TITLES[mode](grade),
    rows: sorted.filter((row) => SORT_KEYS[mode](row)[0] === grade),
  }))
}

export const rangeText = (kind, [best, worst]) => `${kind} ${best === worst ? best : `${best}~${worst}`}등급`

export const headline = (size, rows) =>
  `${size}에서 AI 추천 타이어 ${rows.length}종, 빗길 1등급은 ${rows.filter((r) => r.wet[1] === 1).length}종`

export function inquiry({ front, rear }, name) {
  const order = rear ? `앞 2짝 ${front}, 뒤 2짝 ${rear} ${name}` : `${front} ${name} 4짝`
  return `${order} 문의드립니다. 하중지수와 상품코드, 라벨의 연비·빗길 등급이 어떻게 되나요? 최근 6개월 이내 DOT 재고와 공임·얼라인먼트 포함 총액도 부탁드립니다`
}

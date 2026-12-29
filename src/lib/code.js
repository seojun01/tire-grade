import { NO_CODE, productCodes } from './grade.js'

const clean = (text) => text.toUpperCase().replace(/[^0-9A-Z]/g, '')
const spec = ({ load, speed }) => `${load}${speed}`

// 장착점이 부른 상품코드를 찾고, 이름과 규격이 같은 타이어 가운데 빗길 등급이 더 좋은 라벨을 고른다.
// 코드가 없으면 빈 배열. 공단 자료에는 같은 코드에 등급이 둘인 것도 있어 나쁜 쪽(wet)으로 판정한다.
export function checkCode(rows, input) {
  const wanted = clean(input)
  if (!wanted) return []
  return rows.flatMap(({ name, slug, labels }) => {
    const own = labels.filter((l) => productCodes(l).some((c) => c !== NO_CODE && clean(c) === wanted))
    if (!own.length) return []
    const said = own.reduce((worst, l) => (l.wet > worst.wet ? l : worst))
    const better = labels.filter((l) => l.wet < said.wet && !own.includes(l))
    // 하중·속도가 같은 것을 먼저 권한다. 다르면 내 차에 맞는지 확인해야 한다
    const [best] = better.filter((l) => productCodes(l)[0] !== NO_CODE)
      .sort((a, b) => (spec(b) === spec(said)) - (spec(a) === spec(said)) || a.wet - b.wet || a.fuel - b.fuel)
    return [{
      name,
      slug,
      wet: said.wet,
      fuel: said.fuel,
      spec: spec(said),
      mixed: own.some((l) => l.wet !== said.wet),
      worse: labels.some((l) => l.wet > said.wet),
      hidden: better.length > 0 && !best, // 더 좋은 라벨은 있는데 코드가 적혀 있지 않다
      best: best && { code: productCodes(best)[0], wet: best.wet, fuel: best.fuel, spec: spec(best), sameSpec: spec(best) === spec(said) },
    }]
  })
}

export function verdict({ wet, best, hidden, worse, mixed }) {
  if (best) return `잠깐, 같은 이름에 빗길 ${best.wet}등급도 있습니다`
  if (hidden) return '빗길 등급이 더 좋은 것도 있지만 상품코드가 적혀 있지 않습니다. 등급을 불러 물어보세요.'
  if (mixed) return `이 코드는 자료에 등급이 둘입니다. 나쁜 쪽인 빗길 ${wet}등급으로 보여줍니다. 라벨을 확인하세요.`
  if (worse) return '이 이름에서 빗길 등급이 가장 좋은 코드입니다'
  return '이 규격에서는 상품코드가 달라도 빗길 등급이 같습니다'
}

export const askFor = (size, { name, best }) =>
  `${size} ${name}, 상품코드 ${best.code}(${best.spec}, 빗길 ${best.wet}등급)로 4짝 주문할 수 있나요? 최근 6개월 이내 DOT 재고와 공임·얼라인먼트 포함 총액도 부탁드립니다`

// 눌러 볼 예시: 많이 추천된 타이어 가운데 더 좋은 코드가 있는 것
export function exampleCode(rows) {
  const codes = [...rows].sort((a, b) => b.mentions4w - a.mentions4w)
    .flatMap(({ labels }) => [...labels].sort((a, b) => b.wet - a.wet).flatMap(productCodes)).filter((c) => c !== NO_CODE)
  const found = (code) => checkCode(rows, code)[0]?.best
  return codes.find((c) => found(c)?.sameSpec) ?? codes.find(found) ?? codes[0]
}

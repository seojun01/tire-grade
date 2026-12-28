// 제조사 자료로 확인한 겨울용·올웨더 목록(winter.json)에 이번 4주의 언급 수를 붙인다. 언급이 없으면 뺀다.
const key = (name) => name.toLowerCase().replace(/[^0-9a-z가-힣]/g, '')

export function winterTires(list, tires, unmatched) {
  const seen = [
    ...tires.map(({ slug, name, aliases, mentions4w }) => ({ names: [name, ...aliases].map(key), slug, mentions4w })),
    ...unmatched.map(({ name, mentions4w }) => ({ names: [key(name)], mentions4w })),
  ]
  return list
    .map(({ names, ...tire }) => {
      const own = names.map(key)
      const found = seen.filter((s) => s.names.some((n) => own.includes(n)))
      return { ...tire, mentions4w: found.reduce((sum, s) => sum + s.mentions4w, 0), slug: found.find((s) => s.slug)?.slug }
    })
    .filter((tire) => tire.mentions4w)
    .sort((a, b) => b.mentions4w - a.mentions4w || a.name.localeCompare(b.name, 'ko'))
}

export const SIZE_SLOT = '[타이어 규격]' // 규격을 고르고 왔으면 화면에서 그 규격으로 바꾼다

export const KINDS = { winter: '겨울용', allweather: '올웨더' }
// 종류마다 그 답변이 나온 GenRank 질문
export const ASKED = { winter: 'tires-winter-driving-ko', allweather: 'all-weather-car-tires' }

export const winterInquiry = (name, size = SIZE_SLOT) =>
  `${size} ${name} 4짝 문의드립니다. 이 규격이 있나요? 옆면에 눈길 인증(3PMSF) 표시가 있나요? 최근 6개월 이내 DOT 재고와 공임·얼라인먼트 포함 총액도 부탁드립니다`

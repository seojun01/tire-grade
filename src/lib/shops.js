// AI 답변이 장착점과 함께 말했지만 장착점이 아닌 이름(앱, 온라인 서비스, 상품권, 안내 글). 이름이 정확히 같을 때만 나누고, 모르는 이름은 장착점으로 둔다.
const SERVICES = new Set([
  '11번가', '네이버', '네이버 쇼핑', '네이버 예약', '네이버 포털', '네이버쇼핑', '다나와', '다나와 자동차',
  '마이클', '마이클 앱', '마이클(Mycle)', '마이클 천안시 타이어샵 추천 TOP 10', '카카오맵', '쿠팡',
  '타이어몰', '타이어픽', '타이어픽 앱', '한국타이어 티스테이션몰',
  '오늘의가입', '창원사랑상품권', '파주 타이어 가이드', '펀더풀',
])

export const splitShops = (shops) => ({
  stores: shops.filter((s) => !SERVICES.has(s.name)),
  services: shops.filter((s) => SERVICES.has(s.name)),
})

// "티스테이션 남춘천역점"처럼 지점 이름이 따로 있으면 나눈다. 카드에서 지점을 크게 쓴다
export function splitBranch(name) {
  const [, brand = '', branch = name] = name.match(/^(.*\S)\s+(\S+점)$/) ?? []
  return { brand, branch }
}

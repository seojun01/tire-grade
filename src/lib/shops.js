// AI 답변이 장착점과 함께 말한 앱과 온라인 서비스. 이름이 정확히 같을 때만 나누고, 모르는 이름은 장착점으로 둔다.
const SERVICES = new Set([
  '11번가', '네이버', '네이버 쇼핑', '네이버 예약', '네이버 포털', '네이버쇼핑', '다나와', '다나와 자동차',
  '마이클', '마이클 앱', '마이클(Mycle)', '마이클 천안시 타이어샵 추천 TOP 10', '카카오맵', '쿠팡',
  '타이어몰', '타이어픽', '타이어픽 앱', '한국타이어 티스테이션몰',
])

export const splitShops = (shops) => ({
  stores: shops.filter((s) => !SERVICES.has(s.name)),
  services: shops.filter((s) => SERVICES.has(s.name)),
})

export const SITE_NAME = '같은 타이어, 다른 등급' // 임시 이름

// 타이어·카테고리 페이지 주소는 아직 확인하지 못해 질문 페이지로 잇는다.
export const genrankUrl = (kind, slug) =>
  `https://www.genrank.com/ko-kr/q/${kind === 'question' ? slug : 'car-tires-ko'}`

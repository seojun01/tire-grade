export const SITE_NAME = '1.6' // 일쩜육. 타이어 마모 한계 1.6mm에서 땄다
// 1과 6은 타이어 블록, 빨간 점은 홈 바닥의 마모 한계 돌기다. public/favicon.svg도 같은 그림이다
export const LOGO = '<path d="M20 18H34V82H20V36L10 41V26Z"/><path d="M80 37V33Q80 24.5 71.5 24.5H66Q57.5 24.5 57.5 33V67Q57.5 75.5 66 75.5H71.5Q80 75.5 80 67V55Q80 46.5 71.5 46.5H57.5" fill="none" stroke="currentColor" stroke-width="13"/><path d="M37 71h11v11H37Z" fill="#ef4444"/>'
export const LOGO_BOX = '10 18 76.5 64'

// 타이어·카테고리 페이지 주소는 아직 확인하지 못해 질문 페이지로 잇는다.
export const genrankUrl = (question = 'car-tires-ko') => `https://www.genrank.com/ko-kr/q/${question}`

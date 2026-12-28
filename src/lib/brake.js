// 산업통상자원부 고시 「자동차용 타이어의 에너지소비효율 측정 및 등급기준·표시 등에 관한 규정」 별표 3, 승용차용(C1) 젖은 노면 제동력 지수의 등급별 하한
export const WET_INDEX = { 1: 1.55, 4: 1.1 }

// 사람이 보고 누르기 어려운 빠르기. 이보다 빠르면 짐작으로 누른 것으로 본다
export const MIN_MS = 130
export const MAX_MS = 3000

export const validReaction = (ms) => ms >= MIN_MS && ms <= MAX_MS
export const SPEED = 60 // km/h

// 화면에 쓰는 초(소수 둘째 자리)로 계산해 누가 곱해 봐도 같은 값이 나온다. 속도와 시간만 쓰고 등급은 넣지 않는다
export const reaction = (ms) => {
  const seconds = (ms / 1000).toFixed(2)
  return { seconds, meters: (seconds * SPEED / 3.6).toFixed(1) }
}

export const waitMs = (random = Math.random()) => 1800 + random * 2700

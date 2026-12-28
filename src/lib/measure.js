const CARD_WIDTH = 85.6 // mm, 카드 긴 변

const CHECK = '확인 필요. 100원 동전으로 다시 보거나 장착점에서 확인하세요'

// 판정 구간. upTo는 0.1mm 단위 정수다
export const VERDICTS = [
  { upTo: 10, zone: 'replace', label: '교체', range: '~1.0', text: '홈 깊이가 1.0mm 이하입니다. 안전을 위해 바로 교체하세요.' },
  { upTo: 21, zone: 'check', label: '확인 필요', range: '1.1~2.1', text: `${CHECK}. 교체할 때가 됐을 수 있습니다` },
  { upTo: 24, zone: 'caution', label: '주의', range: '2.2~2.4', text: '주의 구간입니다. 비 오는 날이나 장거리 주행 전에 다시 재 보세요.' },
  { upTo: 35, zone: 'check', label: '확인 필요', range: '2.5~3.5', text: CHECK },
  { upTo: Infinity, zone: 'ok', label: '여유', range: '3.6~', text: '여유가 있습니다. 다음 계절이 바뀔 때 다시 재 보세요.' },
]

export const pxPerMm = (cardWidthPx) => cardWidthPx / CARD_WIDTH
export const median3 = (values) => [...values].sort((a, b) => a - b)[1]
export const verdict = (mm) => VERDICTS.find((v) => Math.round(mm * 10) <= v.upTo)
export const zone = (mm) => verdict(mm).zone

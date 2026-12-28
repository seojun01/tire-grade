const CARD_WIDTH = 85.6 // mm, 카드 긴 변

const PHONE_WIDTH = 71 // mm, 흔한 폰 화면 폭. 카드로 맞추기 전의 시작 크기에만 쓴다
const SPREAD_LIMIT = 10 // 0.1mm 단위. 세 값이 이만큼 벌어지면 판정하지 않는다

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

// 시작 크기가 실제보다 작으면 홈이 깊게 읽혀 위험하다
export const startCardWidth = (width, touch) =>
  touch && width <= 480 ? Math.round((width / PHONE_WIDTH) * CARD_WIDTH) : 300

export function judge(trials) {
  const mm = median3(trials)
  const lowest = Math.min(...trials)
  const spread = Math.round(Math.max(...trials) * 10) - Math.round(lowest * 10)
  const found = verdict(mm)
  const lowZone = verdict(lowest)
  const low = `가장 낮은 값 ${lowest.toFixed(1)}mm는 ${lowZone.label} 구간입니다.`
  if (spread < SPREAD_LIMIT || found.zone === 'replace') {
    return { ...found, mm, low: lowZone.upTo < found.upTo ? `${low} 그 자리를 다시 확인하세요.` : '' }
  }
  const warning = lowZone.zone !== 'ok' ? ` ${low} 그 자리부터 재세요.` : ''
  return {
    zone: 'again',
    label: '다시 재기',
    mm: null,
    text: `세 값이 1.0mm 이상 벌어졌습니다. 세 번 모두 같은 타이어인지 확인하고 다시 재세요.${warning} 그래도 벌어지면 장착점에서 확인하세요.`,
  }
}

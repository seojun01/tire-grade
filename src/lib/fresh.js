const DAY = 86400000

// 매주 월요일에 갱신하므로 두 주를 넘기면 갱신이 한 번 넘게 빠진 것이다
export const STALE_DAYS = 14

export const ageDays = (week, today) => Math.round((Date.parse(today) - Date.parse(week)) / DAY)
export const isStale = (week, today) => ageDays(week, today) > STALE_DAYS

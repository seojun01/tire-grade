// 마모 수첩. 날짜는 모두 방문자 달력의 "2026-12-28" 글자이고, 글자 순서가 날짜 순서다.
import { parseSize } from './grade.js'
import { verdict } from './measure.js'

const KEY = 'tire-notebook-v1'
export const MAX_DEPTH = 12 // mm

const tenths = (mm) => Math.round(mm * 10)
const pad = (n, width = 2) => String(n).padStart(width, '0')
const iso = (y, m, d) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`

export const localDate = (now = new Date()) => iso(now.getFullYear(), now.getMonth() + 1, now.getDate())

// 날짜 계산은 시간대와 서머타임이 없는 UTC에서 한다. 넘치는 일과 월은 Date가 넘겨 준다
const utc = (y, m, d) => new Date(Date.UTC(y, m - 1, d))
const split = (date) => date.split('-').map(Number)
const fromUtc = (time) => iso(time.getUTCFullYear(), time.getUTCMonth() + 1, time.getUTCDate())
const isDate = (text) => /^\d{4}-\d{2}-\d{2}$/.test(text) && fromUtc(utc(...split(text))) === text

function addDays(date, days) {
  const [y, m, d] = split(date)
  return fromUtc(utc(y, m, d + days))
}

// 8월 31일의 6개월 뒤는 2월 마지막 날이다
function addMonths(date, months) {
  const [y, m, d] = split(date)
  const lastDay = utc(y, m + months + 1, 0).getUTCDate()
  return fromUtc(utc(y, m + months, Math.min(d, lastDay)))
}

export const addEntry = (entries, entry) =>
  [...entries.filter((e) => e.date !== entry.date), entry].sort((a, b) => (a.date < b.date ? -1 : 1))

// 기기 날짜가 틀렸을 때 적힌 뒤 날짜 기록이 오늘 기록을 가리지 않게 한다
export const upTo = (entries, today) => entries.filter((e) => e.date <= today)

const isDepth = (mm) => Number.isFinite(mm) && mm >= 0 && mm <= MAX_DEPTH

export function parseDepth(text) {
  if (!/^\s*\d{1,2}([.,]\d+)?\s*$/.test(text)) return null
  const mm = Number(text.replace(',', '.'))
  return isDepth(mm) ? tenths(mm) / 10 : null
}

function canWrite(storage) {
  try {
    storage.setItem(`${KEY}-test`, '')
    storage.removeItem(`${KEY}-test`)
    return true
  } catch {
    return false
  }
}

// 다른 판이 쓴 값이나 깨진 값에서도 읽을 수 있는 부분은 살린다
export function load(storage) {
  let value
  try {
    value = JSON.parse(storage.getItem(KEY))
  } catch {
    // 막힌 저장소이거나 깨진 값
  }
  const { entries, dot, size } = value ?? {}
  return {
    entries: (Array.isArray(entries) ? entries : [])
      .filter((e) => e && isDate(e.date) && isDepth(e.front) && isDepth(e.rear))
      .reduce((all, { date, front, rear }) => addEntry(all, { date, front, rear }), []),
    dot: typeof dot === 'string' && parseDot(dot) ? dot : null,
    size: typeof size === 'string' ? parseSize(size) : null,
    ok: canWrite(storage),
  }
}

export function save(storage, { entries, dot, size }) {
  try {
    storage.setItem(KEY, JSON.stringify({ entries, dot, size }))
    return true
  } catch {
    return false
  }
}

export const rotationDue = (front, rear) => Math.abs(tenths(front) - tenths(rear)) >= 20

// 닳은 타이어는 다시 깊어지지 않으므로, 오래된 기록이어도 교체와 확인 필요는 남긴다
export function depthZone(mm, old) {
  const found = verdict(mm)
  return old && ['ok', 'caution'].includes(found.zone) ? { zone: '', label: '다시 재세요' } : found
}

// 앞이나 뒤가 깊어졌으면 타이어를 바꾸거나 옮긴 것이므로 그 뒤의 기록만 쓴다
export function wearPerMonth(entries, side) {
  const start = entries.reduce((from, e, i) =>
    (i && ['front', 'rear'].some((s) => tenths(e[s]) > tenths(entries[i - 1][s])) ? i : from), 0)
  const first = entries[start]
  const last = entries[entries.length - 1]
  if (!first) return null
  const days = (utc(...split(last.date)) - utc(...split(first.date))) / 86400000
  return days < 30 ? null : ((first[side] - last[side]) / days) * (365.25 / 12)
}

// 몇째 주의 첫날. 1월 1일부터 7일씩 세므로 실제 생산 주보다 며칠 이를 수 있다
export const madeOn = ({ week, year }) => fromUtc(utc(year, 1, 1 + (week - 1) * 7))

// 네 자리 표기는 2000년부터 쓰였으므로 연도는 언제나 20YY다
export function parseDot(text, today = localDate()) {
  const m = text.match(/(\d{2})(\d{2})\s*$/)
  if (!m) return null
  const made = { week: Number(m[1]), year: 2000 + Number(m[2]) }
  return made.week >= 1 && made.week <= 53 && madeOn(made) <= today ? made : null
}

export const REMINDERS = [
  { id: 'rotation', title: '타이어 앞뒤 위치교환', when: '마지막 기록 6개월 뒤', note: '앞뒤 규격이 같은 차라면 위치교환을 하고 홈 깊이를 다시 재세요.' },
  { id: 'age', title: '제조 4년 타이어 점검', when: '제조 4년 뒤', note: '갈라진 곳이 없는지 장착점에서 점검받으세요. 바꿔야 한다는 뜻은 아닙니다.' },
  { id: 'rain', title: '장마 전 타이어 확인', when: '매년 6월 1일', note: '홈 깊이와 공기압을 확인하세요.' },
  { id: 'snow', title: '눈 오기 전 타이어 확인', when: '매년 11월 15일', note: '홈 깊이와 공기압을 확인하고, 눈길을 다닌다면 겨울용 타이어를 준비하세요.' },
]

export function reminders(entries, dot, today = localDate()) {
  const year = Number(today.slice(0, 4))
  const next = (day) => `${today.slice(5) <= day ? year : year + 1}-${day}`
  const made = dot && parseDot(dot, today)
  const last = upTo(entries, today).pop()
  const dates = {
    rotation: addMonths(last?.date ?? today, 6),
    age: made ? addMonths(madeOn(made), 48) : null,
    rain: next('06-01'),
    snow: next('11-15'),
  }
  return REMINDERS.map(({ id, title, note, when }) => {
    const date = dates[id]
    // 해마다 오는 일정은 해마다 다른 UID를 써야 지난 일정을 덮어쓰지 않는다
    const yearly = id === 'rain' || id === 'snow'
    // 브라우저가 기록을 지워도 캘린더에 마지막 기록이 남게 한다
    const record = id === 'rotation' && last
      ? `\n마지막 기록 ${last.date}: 앞 ${last.front.toFixed(1)}mm, 뒤 ${last.rear.toFixed(1)}mm` : ''
    return {
      id, title, note: note + record, when, date,
      uid: `${id}${yearly ? `-${date.slice(0, 4)}` : ''}@tire-notebook`,
      due: date !== null && date <= today,
      inFile: date !== null && date >= today,
    }
  })
}

const escapeText = (text) => text.replace(/[\\;,]/g, '\\$&').replace(/\r\n|\r|\n/g, '\\n')

// 한 줄은 75바이트까지다. 한글은 한 글자가 3바이트라 글자 사이에서만 접는다
function fold(line) {
  const encoder = new TextEncoder()
  let out = ''
  let bytes = 0
  for (const char of line) {
    const size = encoder.encode(char).length
    if (bytes + size > 75) {
      out += '\r\n '
      bytes = 1
    }
    out += char
    bytes += size
  }
  return out
}

export function buildIcs(events, now = new Date()) {
  const day = (date) => date.replace(/-/g, '')
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '')
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//tire-notebook//KO',
    ...events.flatMap(({ uid, date, title, note }) => [
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${day(date)}`,
      `DTEND;VALUE=DATE:${day(addDays(date, 1))}`,
      `SUMMARY:${escapeText(title)}`,
      `DESCRIPTION:${escapeText(note)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(title)}`,
      'TRIGGER:PT9H',
      'END:VALARM',
      'END:VEVENT',
    ]),
    'END:VCALENDAR',
  ].map((line) => `${fold(line)}\r\n`).join('')
}

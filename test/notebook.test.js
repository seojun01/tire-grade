import assert from 'node:assert/strict'
import test from 'node:test'
import { addEntry, buildIcs, depthZone, load, localDate, madeOn, parseDepth, parseDot, reminders, rotationDue, save, upTo, wearPerMonth } from '../src/lib/notebook.js'

const TODAY = '2026-12-28'
const entry = (date, front, rear = front) => ({ date, front, rear })
const memory = (value) => ({ value, getItem() { return this.value ?? null }, setItem(key, v) { if (key === 'tire-notebook-v1') this.value = v }, removeItem() {} })
const dates = (...args) => Object.fromEntries(reminders(...args).map((r) => [r.id, r.date]))

test('저장한 것을 그대로 읽는다', () => {
  const state = { entries: [entry('2026-12-28', 6, 4.1)], dot: '3524', size: '225/55R17' }
  const storage = memory()
  assert.equal(save(storage, state), true)
  assert.deepEqual(load(storage), { ...state, ok: true })
})

test('막힌 저장소와 깨진 값에도 멈추지 않는다', () => {
  const empty = { entries: [], dot: null, size: null }
  assert.equal(save({ setItem() { throw new Error('blocked') } }, empty), false)
  assert.equal(save(undefined, empty), false)
  assert.deepEqual(load(undefined), { ...empty, ok: false })
  assert.deepEqual(load({ getItem: () => '{깨진 값' }).entries, [])
  assert.equal(load({ ...memory(), setItem() { throw new Error('full') } }).ok, false)
  for (const value of ['{깨진 값', 'null', '5', '"글"', '[]', '{"entries":{"a":1},"dot":3524,"size":17}']) assert.deepEqual(load(memory(value)), { ...empty, ok: true }, value)
})

test('저장된 값에서 깨진 부분만 버린다', () => {
  const good = entry('2026-10-01', 5)
  const bad = [null, 7, {}, entry('2026-02-30', 5), entry('2026-1-1', 5), entry('2026-10-02', '5'), entry('2026-10-02', 12.1), entry('2026-10-02', 5, -1), entry(20261002, 5)]
  const read = (value) => load(memory(JSON.stringify(value)))
  assert.deepEqual(read({ version: 9, entries: [...bad, { ...good, extra: 1 }], dot: '5424', size: '225 55 17' }), { entries: [good], dot: null, size: '225/55R17', ok: true })
  assert.deepEqual(read({ entries: [entry('2026-11-01', 4), good, entry('2026-11-01', 3)], dot: '3524', size: '<b>' }), { entries: [good, entry('2026-11-01', 3)], dot: '3524', size: null, ok: true })
})

test('같은 날 다시 저장하면 바꾸고 날짜 순서를 지킨다', () => {
  const entries = [entry('2026-10-01', 5), entry(TODAY, 4)]
  assert.deepEqual(addEntry(entries, entry(TODAY, 3)), [entry('2026-10-01', 5), entry(TODAY, 3)])
  assert.deepEqual(addEntry(entries, entry('2026-11-01', 4.5)).map((e) => e.date), ['2026-10-01', '2026-11-01', TODAY])
})

test('날짜는 방문자의 달력 날짜다', () => {
  const zone = process.env.TZ
  process.env.TZ = 'Asia/Seoul'
  assert.equal(localDate(new Date('2026-12-27T23:00:00Z')), '2026-12-28') // 한국 08:00
  process.env.TZ = 'America/Los_Angeles'
  assert.equal(localDate(new Date('2026-12-28T05:00:00Z')), '2026-12-27')
  if (zone === undefined) delete process.env.TZ
  else process.env.TZ = zone
})

test('깊이는 0에서 12까지 0.1mm로 읽는다', () => {
  assert.deepEqual(['0', ' 6.1 ', '6,1', '3.84', '12'].map(parseDepth), [0, 6.1, 6.1, 3.8, 12])
  for (const text of ['', ' ', '12.1', '-1', '1e1', '0x5', '6mm', '<b>', '.']) assert.equal(parseDepth(text), null, text)
})

test('앞뒤 차이가 2mm 이상이면 위치교환 때다', () => {
  assert.equal(rotationDue(6, 4), true)
  assert.equal(rotationDue(6, 4.1), false)
  assert.equal(rotationDue(6.1, 4.1), true)
  assert.equal(rotationDue(4.1, 6.1), true)
})

test('오래된 기록은 여유와 주의만 다시 재게 하고, 교체와 확인 필요는 남긴다', () => {
  const show = (mm, old) => { const { zone, label } = depthZone(mm, old); return [zone, label] }
  const again = ['', '다시 재세요']
  assert.deepEqual([6, 2.3, 3, 1.7, 1.6].map((mm) => show(mm, true)), [again, again, ['check', '확인 필요'], ['check', '확인 필요'], ['replace', '교체']])
  assert.deepEqual([6, 2.3, 3, 1].map((mm) => show(mm, false)), [['ok', '여유'], ['caution', '주의'], ['check', '확인 필요'], ['replace', '교체']])
})

test('한 달에 닳는 깊이', () => {
  const one = entry('2026-01-01', 7)
  assert.equal(wearPerMonth([], 'front'), null)
  assert.equal(wearPerMonth([one], 'front'), null)
  assert.equal(wearPerMonth([one, entry('2026-01-30', 6)], 'front'), null) // 29일
  assert.ok(wearPerMonth([one, entry('2026-01-31', 6)], 'front') > 1) // 30일
  assert.equal(wearPerMonth([one, entry('2026-06-01', 8)], 'front'), null)
  const year = [one, entry('2027-01-01', 4.6, 5.8)]
  assert.equal(wearPerMonth(year, 'front').toFixed(2), '0.20')
  assert.equal(wearPerMonth(year, 'rear').toFixed(2), '0.10')
})

test('타이어를 바꾸거나 앞뒤를 옮긴 뒤의 기록만 쓴다', () => {
  const changed = [entry('2026-01-01', 3), entry('2026-05-01', 2), entry('2026-06-01', 8), entry('2027-06-01', 6.8)]
  assert.equal(wearPerMonth(changed, 'front').toFixed(2), '0.10')
  assert.equal(wearPerMonth(changed.slice(0, 3), 'front'), null)
  // 위치교환: 앞은 깊어지고 뒤는 얕아진다. 뒤가 닳은 것이 아니다
  assert.equal(wearPerMonth([entry('2026-01-01', 4, 6), entry('2026-06-01', 6, 4)], 'rear'), null)
})

test('DOT 뒤 네 자리로 만든 주를 읽는다', () => {
  assert.deepEqual(parseDot('3524', TODAY), { week: 35, year: 2024 })
  assert.deepEqual(parseDot('DOT 4B08 4DHR 0120', TODAY), { week: 1, year: 2020 })
  assert.deepEqual(parseDot('5320', TODAY), { week: 53, year: 2020 })
  assert.deepEqual(parseDot('5226', TODAY), { week: 52, year: 2026 })
  for (const text of ['5424', '0024', '352', '', '35 24', '0127', '3599']) assert.equal(parseDot(text, TODAY), null, text)
  assert.equal(madeOn({ week: 35, year: 2024 }), '2024-08-26')
})

test('다음 할 일의 날짜', () => {
  assert.deepEqual(dates([], null, TODAY), { rotation: '2027-06-28', age: null, rain: '2027-06-01', snow: '2027-11-15' })
  assert.deepEqual(dates([entry('2026-08-31', 5)], '3524', TODAY), { rotation: '2027-02-28', age: '2028-08-26', rain: '2027-06-01', snow: '2027-11-15' })
  assert.equal(dates([entry('2027-08-31', 5)], null, '2027-09-01').rotation, '2028-02-29')
  assert.equal(dates([], '0920', TODAY).age, '2024-02-26')
  assert.deepEqual([dates([], null, '2027-06-01').rain, dates([], null, '2027-06-02').rain], ['2027-06-01', '2028-06-01'])
})

test('오늘보다 뒤 날짜의 기록은 마지막 기록으로 치지 않는다', () => {
  const entries = [entry('2026-10-01', 5), entry(TODAY, 4), entry('2099-01-01', 7)]
  assert.deepEqual(upTo(entries, TODAY), entries.slice(0, 2))
  assert.equal(dates(entries, null, TODAY).rotation, '2027-06-28')
  assert.equal(dates(entries.slice(2), null, TODAY).rotation, '2027-06-28')
})

test('오늘이거나 지난 일은 지금 할 일이고, 지난 날짜는 파일에 넣지 않는다', () => {
  const flags = (...args) => Object.fromEntries(reminders(...args).map((r) => [r.id, [r.due, r.inFile]]))
  assert.deepEqual(flags([entry('2026-01-10', 5)], '0920', TODAY), { rotation: [true, false], age: [true, false], rain: [false, true], snow: [false, true] })
  assert.deepEqual(flags([], null, '2027-06-01'), { rotation: [false, true], age: [false, false], rain: [true, true], snow: [false, true] })
})

test('위치교환 일정에 마지막 기록을 적어 둔다', () => {
  const note = (entries) => reminders(entries, '3524', TODAY).map((r) => r.note)
  const [rotation, ...others] = note([entry('2026-10-01', 5), entry(TODAY, 3.4, 5.6), entry('2099-01-01', 7)])
  assert.ok(rotation.endsWith('\n마지막 기록 2026-12-28: 앞 3.4mm, 뒤 5.6mm'))
  for (const text of [...others, ...note([])]) assert.doesNotMatch(text, /마지막 기록/)
  const ics = buildIcs(reminders([entry(TODAY, 3.4, 5.6)], null, TODAY).filter((r) => r.inFile))
  assert.ok(ics.replaceAll('\r\n ', '').includes('\\n마지막 기록 2026-12-28: 앞 3.4mm\\, 뒤 5.6mm\r\n'))
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line)
})

const EVENTS = [
  { uid: 'rotation@tire-notebook', date: '2026-12-31', title: '점검, 하나; 둘', note: '역슬래시 \\ 와\n줄바꿈. ' + '한글이 길게 이어져도 글자가 깨지지 않는다 '.repeat(6) },
  { uid: 'rain-2027@tire-notebook', date: '2027-06-01', title: '장마 전', note: '짧은 글' },
]

test('ics는 CRLF, 종일 일정, 고정 UID를 쓴다', () => {
  const ics = buildIcs(EVENTS, new Date('2026-12-28T03:04:05.678Z'))
  assert.match(ics, /^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\nPRODID:.+\r\n/)
  assert.match(ics, /END:VCALENDAR\r\n$/)
  assert.doesNotMatch(ics.replaceAll('\r\n', ''), /[\r\n]/)
  assert.match(ics, /\r\nDTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\n/)
  assert.equal(ics.match(/\r\nDTSTAMP:20261228T030405Z\r\n/g).length, 2)
  const uids = (text) => text.match(/^UID:.+$/gm)
  assert.deepEqual(uids(ics), uids(buildIcs(EVENTS)))
})

test('ics는 특수 문자를 막고 75바이트에서 글자를 쪼개지 않고 접는다', () => {
  const ics = buildIcs(EVENTS)
  const lines = ics.split('\r\n')
  assert.ok(lines.some((line) => line.startsWith(' ')))
  for (const line of lines) assert.ok(Buffer.byteLength(line) <= 75, line)
  assert.doesNotMatch(ics, /\uFFFD/)
  const unfolded = ics.replaceAll('\r\n ', '')
  assert.ok(unfolded.includes('\r\nSUMMARY:점검\\, 하나\\; 둘\r\n'))
  assert.ok(unfolded.includes(`\r\nDESCRIPTION:${EVENTS[0].note.replace('\\', '\\\\').replace('\n', '\\n')}\r\n`))
})

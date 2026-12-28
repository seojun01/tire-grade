import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { carLabel, groupCars, groupMakers, sourceName } from '../src/lib/cars.js'
import { inquiry, parseSize } from '../src/lib/grade.js'

const data = (name) => JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url)))
const cars = data('cars')
const questions = new Set(data('questions').map((q) => q.slug))
const unique = (list) => assert.equal(new Set(list).size, list.length, list.join(', '))

test('차마다 이름, 연식, 질문, 제조사 출처가 있다', () => {
  assert.ok(cars.length > 0)
  for (const car of cars) {
    const { slug, name, years, trim, question, source } = car
    assert.match(slug, /^[a-z0-9-]+$/)
    assert.ok(name)
    assert.match(years, /^20\d{2}년형$/)
    assert.ok(trim === undefined || trim)
    assert.ok(questions.has(question), question)
    assert.ok(source.startsWith('https://'), source)
    assert.ok(sourceName(source), source)
  }
})

test('규격을 읽을 수 있고 인치와 맞는다', () => {
  for (const car of cars) {
    assert.ok(car.options.length > 0)
    for (const { rim, front, rear, trim } of car.options) {
      const label = `${car.name} ${carLabel(car)} ${front}`
      assert.equal(parseSize(front), front, label)
      assert.equal(Number(front.split('R')[1]), rim, label)
      assert.ok(rear === null || parseSize(rear) === rear, label)
      assert.ok(trim === undefined || trim, label)
    }
  }
})

test('같은 차에 같은 연식이 없고, 한 연식에 같은 선택지가 없다', () => {
  unique(cars.map((c) => `${c.slug} ${carLabel(c)}`))
  unique(cars.map((c) => c.source))
  for (const { options } of cars) unique(options.map((o) => `${o.rim} ${o.trim ?? ''}`))
})

test('차종으로 묶으면 이름과 질문이 하나다', () => {
  const models = groupCars(cars)
  unique(models.map((m) => m.slug))
  unique(models.map((m) => m.name))
  for (const { name, question, entries } of models) {
    assert.ok(entries.every((e) => e.name === name && e.question === question), name)
  }
  assert.deepEqual(
    groupCars([
      { slug: 'a', name: '가', question: 'q', options: [{ rim: 18 }, { rim: 17 }] },
      { slug: 'a', name: '가', question: 'q', options: [{ rim: 17 }, { rim: 20 }] },
    ])[0].rims,
    [17, 18, 20],
  )
})

test('하이브리드가 따로 있는 차는 나머지 연식이 하이브리드가 아니라고 결과 옆에도 적는다', () => {
  const models = groupCars(cars)
  assert.ok(models.some((m) => m.hasHybrid) && models.some((m) => !m.hasHybrid))
  for (const { slug, name, entries, hasHybrid } of models) {
    const file = new URL(`../dist/car/${slug}/index.html`, import.meta.url)
    assert.ok(existsSync(file), 'dist/가 없습니다. 먼저 npm run build를 돌리세요')
    const [pickers, result] = readFileSync(file, 'utf8').split('class="fit-check"')
    const note = '하이브리드라고 적히지 않은 연식은 하이브리드가 아닌 모델의 규격입니다'
    assert.equal(pickers.includes(note), hasHybrid, name)
    const plain = entries.filter((e) => !e.trim).flatMap((e) => e.options).length
    assert.equal(result.split('하이브리드 아님').length - 1, hasHybrid ? plain : 0, name)
    if (!hasHybrid) assert.ok(!(pickers + result).split('<footer')[0].includes('하이브리드'), name)
  }
})

test('제조사별 목록에 모든 차가 한 번씩 있다', () => {
  const makers = groupMakers(cars)
  assert.deepEqual(makers.map((m) => m.maker), ['현대자동차', '기아', '제네시스'])
  assert.deepEqual(makers.flatMap((m) => m.models.map((x) => x.slug)).sort(), groupCars(cars).map((m) => m.slug).sort())
})

test('앞뒤 규격이 다르면 문의 문구에 둘 다 쓴다', () => {
  const text = inquiry({ front: '245/45R19', rear: '275/40R19' }, 'OOO')
  for (const part of ['245/45R19', '275/40R19', '앞 2짝', '뒤 2짝']) assert.ok(text.includes(part), part)
})

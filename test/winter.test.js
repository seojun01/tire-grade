import assert from 'node:assert/strict'
import test from 'node:test'
import { winterTires } from '../src/lib/winter.js'

const list = [
  { kind: 'winter', name: '가 윈터', names: ['가 윈터', 'GA Winter'], source: 'a' },
  { kind: 'winter', name: '나 윈터 2', names: ['나 윈터 2'], source: 'b' },
  { kind: 'allweather', name: '다', names: ['다 4S'], source: 'c' },
]

test('표기가 다른 이름의 언급을 합치고 많은 순서로 놓는다', () => {
  const unmatched = [{ name: '가윈터', mentions4w: 2 }, { name: 'GA winter', mentions4w: 3 }, { name: '다 4S', mentions4w: 9 }]
  assert.deepEqual(winterTires(list, [], unmatched).map((t) => [t.name, t.mentions4w, t.slug]), [['다', 9, undefined], ['가 윈터', 5, undefined]])
})

test('공단 등급이 있는 타이어는 별명으로도 찾아 잇는다', () => {
  const tires = [{ slug: 'na', name: 'NA W2', aliases: ['나 윈터 2'], mentions4w: 4 }]
  assert.deepEqual(winterTires(list, tires, []).map((t) => [t.name, t.mentions4w, t.slug]), [['나 윈터 2', 4, 'na']])
})

test('비슷하지만 다른 모델은 합치지 않는다', () => {
  assert.deepEqual(winterTires(list, [], [{ name: '나 윈터 2 SUV', mentions4w: 1 }, { name: '가', mentions4w: 1 }]), [])
})

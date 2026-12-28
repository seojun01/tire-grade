import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { reaction, validReaction, waitMs } from '../src/lib/brake.js'

test('짐작으로 누른 것과 놓친 것은 반응으로 세지 않는다', () => {
  assert.deepEqual([129, 130, 3000, 3001, -Infinity].map(validReaction), [false, true, true, false, false])
  assert.deepEqual([waitMs(0), waitMs(1)], [1800, 4500])
})

test('밟기까지 달린 거리는 화면의 초와 시속 60km를 곱한 값이다', () => {
  assert.deepEqual(reaction(214), { seconds: '0.21', meters: '3.5' })
  assert.deepEqual(reaction(1000), { seconds: '1.00', meters: '16.7' })
})

test('지수를 거리로 읽히게 쓰지 않는다', () => {
  const main = readFileSync(new URL('../dist/brake/index.html', import.meta.url), 'utf8').match(/<main[\s\S]*<\/main>/)[0].replace(/<[^>]+>/g, ' ')
  assert.match(main, /고시 지수.+비교이며 정지거리가 아닙니다/)
  assert.doesNotMatch(main, /\d\s*(m|미터)(?![a-z])/i)
})

import assert from 'node:assert/strict'
import test from 'node:test'
import { orderText, pickBox } from '../src/lib/order.js'

const boxes = [{ code: '19192', wet: 2 }, { code: '16581', wet: 3 }, { code: '18080', wet: 4 }]

test('첫 코드부터 마지막 코드까지 모두 뽑힐 수 있다', () => {
  assert.deepEqual([0, 0.5, 0.999999].map((n) => pickBox(boxes, () => n).code), ['19192', '16581', '18080'])
})

test('더 좋은 등급이 있을 때만 있다고 말한다', () => {
  assert.match(orderText(boxes[2], 2).text, /2등급도 있습니다/)
  assert.doesNotMatch(orderText(boxes[0], 2).text, /도 있습니다/)
})

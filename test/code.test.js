import assert from 'node:assert/strict'
import test from 'node:test'
import { askFor, checkCode, exampleCode, verdict } from '../src/lib/code.js'

const label = (code, wet, load = '104', speed = 'H') => ({ code, wet, fuel: 2, load, speed })
const row = (name, ...labels) => ({ name, slug: name, mentions4w: 1, labels })
const gtx = row('로디안 GTX', label('19192', 2), label('16581', 3), label('18080', 4, '108', 'V'))

test('더 좋은 코드를 알려주고, 하중·속도가 같은지 구분한다', () => {
  const [hit] = checkCode([gtx], ' 16581 ')
  assert.equal(hit.wet, 3)
  assert.deepEqual([hit.best.code, hit.best.wet, hit.best.sameSpec], ['19192', 2, true])
  assert.match(verdict(hit), /빗길 2등급도 있습니다/)
  assert.match(askFor('235/65R17', hit), /상품코드 19192\(104H, 빗길 2등급\)/)
  assert.equal(checkCode([gtx], '18080')[0].best.sameSpec, false)
})

test('하중·속도가 같은 쪽을 등급이 더 좋은 다른 쪽보다 먼저 권한다', () => {
  const [hit] = checkCode([row('A', label('1', 4), label('2', 3), label('3', 1, '100', 'V'))], '1')
  assert.equal(hit.best.code, '2')
})

test('가장 좋은 코드, 등급이 모두 같은 규격, 코드가 없는 더 좋은 라벨', () => {
  assert.match(verdict(checkCode([gtx], '19192')[0]), /가장 좋은/)
  assert.match(verdict(checkCode([row('A', label('1', 3), label('2', 3))], '1')[0]), /등급이 같습니다/)
  assert.match(verdict(checkCode([row('A', label('1', 3), label('', 1))], '1')[0]), /적혀 있지 않습니다/)
})

test('쉼표로 묶인 코드와 소문자, 등급이 둘인 코드', () => {
  assert.equal(checkCode([row('A', label('2388732, 6304982', 3))], '6304982').length, 1)
  assert.equal(checkCode([row('A', label('1A070', 3))], '1a070').length, 1)
  const [hit] = checkCode([row('A', label('1', 2), label('1', 4, '108', 'V'))], '1')
  assert.deepEqual([hit.wet, hit.mixed, hit.best], [4, true, undefined])
})

test('빈 입력, 없는 코드, 코드가 없는 라벨은 찾지 않는다', () => {
  for (const input of ['', ' - ', '99999', '상품코드 표기 없음']) assert.deepEqual(checkCode([gtx, row('A', label('', 1))], input), [])
})

test('예시는 더 좋은 코드가 있는 것을 고른다', () => {
  assert.equal(exampleCode([gtx]), '16581')
  assert.equal(exampleCode([row('A', label('', 1))]), undefined)
})

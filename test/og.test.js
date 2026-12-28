import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ogText } from '../src/lib/og.js'

const tires = JSON.parse(readFileSync(new URL('./fixtures/tires.json', import.meta.url)))
const gtx = tires.find((t) => t.name === '넥센타이어 로디안 GTX')

test('갈린 타이어는 규격과 등급 수를 제목으로 쓴다', () => {
  assert.equal(ogText('tire', gtx).title, '넥센타이어 로디안 GTX 235/65R17, 빗길 등급이 셋입니다')
})

test('갈리지 않은 타이어는 등급 범위를 제목으로 쓴다', () => {
  const labels = [{ size: '205/55R16', wet: 2, fuel: 3 }, { size: '225/45R18', wet: 3, fuel: 3 }]
  assert.deepEqual(ogText('tire', { name: '가', labels }), { title: '가, 빗길 2~3등급', sub: '규격 2개의 빗길·연비 등급' })
})

test('다른 페이지의 글', () => {
  assert.match(ogText('home', { tire: gtx, size: '235/65R17', labels: gtx.labels.filter((l) => l.size === '235/65R17') }).title, /빗길 등급이 셋입니다$/)
  assert.ok(ogText('home', null).title)
  assert.equal(ogText('q', { text: '질문?', answers: 24, wetGrade: 2 }).sub, 'AI 답변 24건 중 빗길 등급을 숫자로 말한 답변 2건')
  assert.equal(ogText('r', { regionName: '춘천시', shops: [{ name: '공임나라' }, { name: '타이어픽' }, { name: '알엠모터스' }] }).title, '춘천시 타이어 장착점 2곳')
  assert.equal(ogText('car', { name: '쏘나타', rims: [16, 17] }).sub, '16·17인치, 제조사 취급설명서 기준')
  assert.ok(ogText('measure').title)
  assert.ok(ogText('notebook').title)
})

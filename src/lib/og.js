// 공유 그림의 글과 모습. 색과 크기는 여기서만 바꾼다.
import { readFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'
import satori from 'satori'
import { pickHero } from '../scripts/dial.js'
import { LOGO, LOGO_BOX } from '../site.js'
import { headline, rangeText, sizesOf, wetRange } from './grade.js'
import { splitShops } from './shops.js'

const WIDTH = 1200
const HEIGHT = 630
const COLORS = { background: '#0f172a', line: '#334155', text: '#f8fafc', muted: '#cbd5e1', accent: '#93b8fb' }

export const splitText = (labels) => `빗길 등급이 ${['둘', '셋', '넷'][new Set(labels.map((l) => l.wet)).size - 2]}입니다`

const TEXT = {
  home: (hero) => hero
    ? { title: `이름도 크기도 같은 타이어인데, ${splitText(hero.labels)}`, sub: `${hero.tire.name} ${hero.size}` }
    : { title: 'AI가 추천한 타이어를 내 규격으로 비교합니다', sub: '한국에너지공단 빗길·연비 등급' },
  size: ({ size, rows }) => ({ title: headline(size, rows), sub: '한국에너지공단 빗길·연비 등급 비교' }),
  tire: (tire) => {
    const hero = pickHero([tire])
    return {
      title: hero ? `${tire.name} ${hero.size}, ${splitText(hero.labels)}` : `${tire.name}, ${rangeText('빗길', wetRange(tire.labels))}`,
      sub: `규격 ${sizesOf([tire]).length}개의 빗길·연비 등급`,
    }
  },
  q: ({ text, answers, wetGrade }) => ({ title: text, sub: `AI 답변 ${answers}건 중 빗길 등급을 숫자로 말한 답변 ${wetGrade}건` }),
  r: ({ regionName, shops }) => ({ title: `${regionName} 타이어 장착점 ${splitShops(shops).stores.length}곳`, sub: 'AI 답변에 이름이 나온 장착점' }),
  car: ({ name, rims }) => ({ title: `${name} 타이어 규격, 연식과 인치로 찾기`, sub: `${rims.join('·')}인치, 제조사 취급설명서 기준` }),
  winter: () => ({ title: 'AI가 추천한 겨울 타이어와 올웨더 타이어', sub: '내 규격으로 장착점에 물어볼 문구까지' }),
  brake: () => ({ title: '앞차가 멈춥니다. 바로 밟을 수 있나요?', sub: '빨리 밟는 건 내 몫, 버티는 건 타이어 몫' }),
  measure: () => ({ title: '종이 한 장으로 타이어 홈 깊이 재기', sub: '동전으로 화면을 맞추고 세 번 잽니다' }),
  notebook: () => ({ title: '내 타이어 마모 수첩', sub: '홈 깊이를 적고 점검 날짜를 캘린더로 받습니다' }),
  about: ({ families, splitFamilies }) => ({
    title: `타이어 ${families}종 중 ${splitFamilies}종은 같은 규격에서도 빗길 등급이 갈립니다`,
    sub: '측정 기준과 한계',
  }),
}

// GenRank 자료를 쓰지 않는 페이지는 출처 대신 적는다
const OWN_NOTES = {
  measure: '대략 확인하는 자입니다. 정확한 깊이는 장착점에서 확인하세요',
  notebook: '기록은 서버로 보내지 않습니다',
}

export const ogText = (kind, item) => TEXT[kind](item)

const box = (style, children) => ({ type: 'div', props: { style: { display: 'flex', ...style }, children } })
const MARK = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOGO_BOX}" color="${COLORS.text}" fill="${COLORS.text}">${LOGO}</svg>`)}`

let fonts

export async function ogImage(kind, item) {
  fonts ??= [{ name: 'IBM Plex Sans KR', data: readFileSync('src/assets/fonts/IBMPlexSansKR-Bold.woff'), weight: 700 }]
  const { title, sub } = ogText(kind, item)
  const size = title.length > 44 ? 54 : title.length > 36 ? 60 : 72
  const svg = await satori(
    box({ width: '100%', height: '100%', boxSizing: 'border-box', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: COLORS.background, color: COLORS.text, wordBreak: 'keep-all' }, [
      box({ alignItems: 'center', gap: 20, fontSize: 34 }, [{ type: 'img', props: { src: MARK, width: 86, height: 72 } }, '일쩜육']),
      box({ flexDirection: 'column', gap: 24 }, [
        // 낱말마다 나눠 235/65R17 같은 규격이 줄 끝에서 끊기지 않게 한다
        box({ flexWrap: 'wrap', columnGap: size * 0.28, fontSize: size, lineHeight: 1.35 }, title.split(' ').map((word) => box({}, word))),
        box({ fontSize: 38, color: COLORS.accent }, sub),
      ]),
      box({ paddingTop: 28, borderTop: `2px solid ${COLORS.line}`, fontSize: 30, color: COLORS.muted },
        OWN_NOTES[kind] ?? `출처: GenRank.com${['r', 'winter'].includes(kind) ? '' : ', 한국에너지공단'}${kind === 'car' ? ', 제조사 취급설명서' : ''}`),
    ]),
    { width: WIDTH, height: HEIGHT, fonts },
  )
  return new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng()
}

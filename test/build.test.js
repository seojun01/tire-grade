// dist/를 읽는다. 먼저 npm run build를 돌린다.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { carLabel, groupCars } from '../src/lib/cars.js'
import { sizeSlug } from '../src/lib/grade.js'
import { winterTires } from '../src/lib/winter.js'
import { splitShops } from '../src/lib/shops.js'

const dist = new URL('../dist/', import.meta.url).pathname
assert.ok(existsSync(dist), 'dist/가 없습니다. 먼저 npm run build를 돌리세요')

const data = (name) => JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url)))
const [cars, map, meta, questions, shops, tires, unmatched, winter] = ['cars', 'map', 'meta', 'questions', 'shops', 'tires', 'unmatched', 'winter'].map(data)
const sizes = [...new Set(tires.flatMap((t) => t.labels.map((l) => l.size)))]

const pages = readdirSync(dist, { recursive: true })
  .filter((file) => file.endsWith('.html') && file !== '404.html')
  .map((file) => ({ path: `/${file.replace(/index\.html$/, '')}`.normalize(), html: readFileSync(dist + file, 'utf8') }))
const pick = (html, pattern) => html.match(pattern)?.[1]
const localPath = (url) => decodeURIComponent(new URL(url, 'http://localhost').pathname)

test('데이터에 있는 만큼 페이지가 있다', () => {
  const expected = [
    '/', '/about/', '/brake/', '/measure/', '/notebook/', '/winter/',
    ...sizes.map((s) => `/size/${sizeSlug(s)}/`),
    ...tires.map((t) => `/tire/${t.slug}/`),
    ...questions.map((q) => `/q/${q.slug}/`),
    ...shops.map((s) => `/r/${s.region}/`),
    ...groupCars(cars).map((c) => `/car/${c.slug}/`),
  ]
  for (const list of [sizes, tires, questions, shops, cars]) assert.ok(list.length > 0)
  assert.deepEqual(pages.map((p) => p.path).sort(), expected.map((p) => p.normalize()).sort())
})

test('제목과 설명이 모두 있고 서로 다르다', () => {
  for (const pattern of [/<title>([^<]+)<\/title>/, /<meta name="description" content="([^"]+)"/]) {
    const values = pages.map((p) => pick(p.html, pattern))
    assert.ok(values.every(Boolean))
    assert.equal(new Set(values).size, pages.length)
  }
})

test('공유 그림이 페이지마다 다른 1200x630 PNG로 있다', () => {
  const seen = new Set()
  for (const { path, html } of pages) {
    const url = pick(html, /<meta property="og:image" content="(https?:\/\/[^"]+)"/)
    assert.ok(url, path)
    const png = readFileSync(dist + localPath(url).slice(1))
    assert.equal(png.toString('latin1', 1, 4), 'PNG', path)
    seen.add(png.toString('base64'))
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], path)
  }
  assert.equal(seen.size, pages.length)
})

test('출처와 측정 주가 있고 검색을 막지 않는다', () => {
  const regionWeeks = new Map(shops.map((s) => [`/r/${s.region}/`, s.weekStart]))
  for (const { path, html } of pages) {
    assert.ok(html.includes('출처: GenRank.com'), path)
    assert.ok(html.includes(`>${regionWeeks.get(path) ?? meta.weekStart}</time> 주 측정`), path)
    assert.ok(!html.includes('noindex'), path)
  }
  assert.match(readFileSync(`${dist}404.html`, 'utf8'), /noindex/)
})

test('질문 페이지는 그 질문이 데이터에 적힌 타이어만 모두 잇는다', () => {
  assert.ok(tires.some((t) => t.questions.length))
  for (const { slug } of questions) {
    const { html } = pages.find((p) => p.path === `/q/${slug}/`)
    const linked = [...html.matchAll(/href="(\/tire\/[^"]+)"/g)].map(([, href]) => localPath(href).normalize())
    const expected = tires.filter((t) => t.questions.includes(slug)).map((t) => `/tire/${t.slug}/`.normalize())
    assert.deepEqual(linked.sort(), expected.sort(), slug)
  }
})

test('지역 페이지는 장착점이 아닌 이름을 나누고 지도에 잇지 않는다', () => {
  for (const { region, regionName, shops: named } of shops) {
    const { html } = pages.find((p) => p.path === `/r/${region}/`)
    const { stores, services } = splitShops(named)
    const maps = [...html.matchAll(/href="https:\/\/map\.naver\.com\/p\/search\/([^"]+)"/g)].map(([, query]) => decodeURIComponent(query))
    assert.deepEqual(maps.sort(), stores.map((s) => `${regionName} ${s.name}`).sort(), region)
    const numbers = [...html.matchAll(/class="pin-no"[^>]*>([\d·]+)</g)].flatMap(([, list]) => list.split('·'))
    assert.equal(new Set(numbers).size, html.match(/class="shop-no"/g)?.length ?? 0, region)
    assert.ok(html.includes(`장착점 ${stores.length}곳</h2>`), region)
    assert.equal(html.includes('장착점이 아닌 이름</h2>'), services.length > 0, region)
    assert.equal(html.match(/답변 \d+건<\/span>/g).length, named.length, region)
  }
})

test('모든 페이지에서 지역 목록으로 가고, 47개 목록은 첫 화면에, 지역 페이지에는 같은 도의 지역만 있다', () => {
  const regionLinks = (html) => new Set([...html.matchAll(/href="(\/r\/[^"]+)"/g)].map(([, href]) => href)).size
  for (const { path, html } of pages) {
    if (path === '/') assert.match(html, /id="regions"/)
    else assert.match(html, /<nav[\s\S]*href="\/#regions"[\s\S]*<\/nav>/, path)
    const region = path.match(/^\/r\/(.+)\/$/)?.[1]
    const near = region ? Object.values(map.places).filter((p) => p.group === map.places[region].group).length - 1 : 0
    assert.equal(regionLinks(html), path === '/' ? shops.length : near, path)
  }
})

test('타이어 페이지의 출처는 그 타이어가 나온 질문이다', () => {
  for (const { slug, questions: asked } of tires) {
    const { html } = pages.find((p) => p.path === `/tire/${slug}/`.normalize())
    assert.ok(asked.includes(pick(html, /href="https:\/\/www\.genrank\.com\/ko-kr\/q\/([^"]+)"/)), slug)
  }
})

test('AI 추천을 보여주는 곳마다 그 답변이 나온 GenRank 질문으로 이어진다', () => {
  const asks = (html) => [...html.matchAll(/genrank\.com\/ko-kr\/q\/([^"]+)"/g)].map(([, slug]) => slug)
  const fresh = tires.filter((t) => t.newThisWeek && t.labels.length)
  const slugs = new Set(fresh.map((t) => `/tire/${t.slug}/`.normalize()))
  for (const path of ['/', '/notebook/']) {
    const rows = pages.find((p) => p.path === path).html.split('<li').filter((li) => slugs.has(localPath(li.match(/href="(\/tire\/[^"]+)"/)?.[1] ?? '/').normalize()))
    assert.equal(rows.length, fresh.length, path)
    for (const li of rows) assert.ok(asks(li.split('</li>')[0]).length, path)
  }
  for (const size of sizes) {
    const season = pages.find((p) => p.path === `/size/${sizeSlug(size)}/`).html.split('class="season"')[1].split('</section>')[0]
    assert.ok(asks(season).length, size)
  }
})

test('규격 페이지는 모두 옆면 숫자를 확인하라고 알려준다', () => {
  for (const size of sizes) assert.ok(pages.find((p) => p.path === `/size/${sizeSlug(size)}/`).html.includes('옆면 숫자와 같은지 확인하세요'), size)
})

test('차 페이지의 첫 HTML에 모든 연식과 규격, 제조사 출처가 있다', () => {
  for (const { slug, name, entries } of groupCars(cars)) {
    const { html } = pages.find((p) => p.path === `/car/${slug}/`)
    assert.ok(html.includes('타이어 옆면 숫자와 같은지 확인해 주세요'), name)
    const rows = html.split('<li class="fit"').slice(1)
    const options = entries.flatMap((e) => e.options.map((o) => ({ ...o, label: carLabel(e), source: e.source })))
    assert.equal(rows.length, options.length, name)
    options.forEach(({ label, rim, front, rear, source }, i) => {
      for (const part of [`${label} · ${rim}인치`, front, rear ?? '', `href="${source}"`]) assert.ok(rows[i].includes(part), `${name} ${label} ${part}`)
    })
  }
})

test('마모 자는 스크립트 없이도 동전 확인과 마모 한계를 알려주고 모든 페이지에서 이어진다', () => {
  const { html } = pages.find((p) => p.path === '/measure/')
  assert.match(pick(html, /<main[^>]*>[\s\S]*?<noscript>([\s\S]*?)<\/noscript>/), /자바스크립트/)
  assert.ok(!/<section class="coin[^>]*needs-js/.test(html))
  for (const part of ['1.6mm', 'href="#ruler"', 'href="#look"', '막대가 낮습니다', '표면과 높이가 같습니다', '감투가 보이나요?', '감투가 보입니다', '감투가 가려집니다', 'GenRank 자료를 쓰지 않습니다']) assert.ok(html.includes(part), part)
  for (const page of pages) assert.ok(page.html.includes('href="/measure/"'), page.path)
})

test('마모 수첩은 스크립트 없이도 계절 점검을 알려주고 타이어 자료를 통째로 싣지 않는다', () => {
  const { html } = pages.find((p) => p.path === '/notebook/')
  assert.match(pick(html, /<main[^>]*>[\s\S]*?<noscript>([\s\S]*?)<\/noscript>/), /자바스크립트/)
  for (const part of ['매년 6월 1일', '매년 11월 15일', '이 브라우저에서는 저장되지 않습니다', '기록과 일정은 GenRank 자료를 쓰지 않습니다']) assert.ok(html.includes(part), part)
  const fresh = [...html.matchAll(/<li data-sizes="([^"]+)"[^>]*><a href="\/tire\/([^"]+)\/"/g)].map(([, own, slug]) => [decodeURIComponent(slug).normalize(), own])
  assert.deepEqual(fresh, tires.filter((t) => t.newThisWeek && t.labels.length).map((t) => [t.slug.normalize(), [...new Set(t.labels.map((l) => l.size))].join(' ')]))
  assert.ok(html.length < 60000, `${html.length}`)
  assert.doesNotMatch(html, /<input[^>]* name=/) // 이름이 없으면 어떤 브라우저도 적은 값을 주소에 싣지 못한다
  for (const page of pages) assert.match(page.html, /href="\/notebook\/["#]/, page.path)
})

test('겨울 타이어 페이지는 언급된 타이어를 모두 제조사 자료와 함께 보여주고, 규격 페이지에서 그 규격으로 이어진다', () => {
  const { html } = pages.find((p) => p.path === '/winter/')
  const rows = winterTires(winter, tires, unmatched)
  assert.equal(html.match(/<li class="tire"/g)?.length ?? 0, rows.length)
  for (const { name, source } of rows) assert.ok(html.includes(name) && html.includes(`href="${source}"`), name)
  assert.ok(html.includes('성능 순위가 아닙니다'))
  for (const size of sizes) {
    const page = pages.find((p) => p.path === `/size/${sizeSlug(size)}/`).html
    assert.ok(page.includes('빗길 등급은 눈길 성능이 아닙니다') && page.includes(`href="/winter/#${sizeSlug(size)}"`), size)
    const extras = page.split('<li class="tire"').slice(1).filter((li) => li.includes('data-extra'))
    assert.ok(extras.length > 0, size)
    const graded = page.split('<li class="tire"').slice(1).filter((li) => !li.includes('data-extra'))
    const folded = graded.filter((li) => /^[^>]*data-more/.test(li)).length
    assert.equal(folded, graded.length > 8 ? graded.length - 6 : 0, size)
    assert.ok(extras.some((li) => !/^[^>]*hidden/.test(li)), size)
    for (const li of extras) assert.ok(/^[^>]*hidden/.test(li) === /^[^>]*data-rest/.test(li) && li.includes('규격 확인 필요') && li.includes(`>${size} `), size)
  }
})

test('쓰지 않기로 한 말이 없다', () => {
  for (const { path, html } of pages) assert.doesNotMatch(html, /미출시|생산 안 됨|제동거리/, path)
})

test('사이트 안 링크가 모두 열린다', () => {
  const missing = pages.flatMap(({ path, html }) => [...html.matchAll(/href="(\/[^"#]*)/g)]
    .map(([, href]) => localPath(href))
    .filter((to) => !existsSync(dist + to.slice(1) + (to.endsWith('/') ? 'index.html' : '')))
    .map((to) => `${path} -> ${to}`))
  assert.deepEqual(missing, [])
})

test('사이트맵에 모든 페이지가 있다', () => {
  const urls = [...readFileSync(`${dist}sitemap-0.xml`, 'utf8').matchAll(/<loc>([^<]+)/g)].map(([, url]) => localPath(url).normalize())
  assert.deepEqual(urls.sort(), pages.map((p) => p.path).sort())
})

test('robots.txt가 모두 허용하고 대표 주소와 같은 도메인의 사이트맵을 알려준다', () => {
  const canonical = pick(pages.find((p) => p.path === '/').html, /<link rel="canonical" href="([^"]+)"/)
  assert.equal(readFileSync(`${dist}robots.txt`, 'utf8'), `User-agent: *\nAllow: /\n\nSitemap: ${canonical}sitemap-index.xml\n`)
  assert.ok(existsSync(`${dist}sitemap-index.xml`))
})

test('규격 화면은 접힌 카드 밖에서 문의 문구를 복사할 수 있다', () => {
  for (const { path, html } of pages.filter((p) => p.path.startsWith('/size/'))) {
    assert.match(html, /<section class="ask"[\s\S]+?button-copy/, path)
  }
})

test('첫 화면에서 넣은 상품코드를 규격 화면의 확인 칸이 받는다', () => {
  for (const { path, html } of pages.filter((p) => p.path.startsWith('/size/'))) assert.ok(html.includes('id="code"'), path)
  const home = pages.find((p) => p.path === '/').html
  const action = pick(home, /class="call-form" action="([^"]+)"/)
  assert.match(action, /#code$/)
  assert.ok(pages.some((p) => p.path === localPath(action)), action)
})

test('첫 화면에 갱신 실패, 느림, 끊김, 없는 코드 안내가 있고 갱신 실패는 숫자판보다 위에 있다', () => {
  const { html } = pages.find(({ path }) => path === '/')
  for (const text of ['새 자료를 받지 못해', '연결이 느립니다', '인터넷 연결이 끊겼습니다', '없는 코드면 없다고']) assert.ok(html.includes(text), text)
  assert.equal(html.split('data-stale=').length, 2)
  assert.ok(html.indexOf('data-stale=') < html.indexOf('class="wheels"'))
})

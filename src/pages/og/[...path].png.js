import cars from '../../data/cars.json'
import meta from '../../data/meta.json'
import questions from '../../data/questions.json'
import shops from '../../data/shops.json'
import tires from '../../data/tires.json'
import { groupCars } from '../../lib/cars.js'
import { compareSize, sizeSlug, sizesOf } from '../../lib/grade.js'
import { ogImage } from '../../lib/og.js'
import { pickHero } from '../../scripts/dial.js'

// 그림 주소는 페이지 주소를 따른다: /tire/a/ -> /og/tire/a.png, / -> /og/home.png (Base.astro)
export function getStaticPaths() {
  const route = (kind, item, slug) => ({ params: { path: slug ? `${kind}/${slug}` : kind }, props: { kind, item } })
  return [
    route('home', pickHero(tires)),
    route('about', meta.stats),
    route('winter'),
    route('brake'),
    route('measure'),
    route('notebook'),
    ...sizesOf(tires).map((size) => route('size', { size, rows: compareSize(tires, size) }, sizeSlug(size))),
    ...tires.map((tire) => route('tire', tire, tire.slug)),
    ...questions.map((question) => route('q', question, question.slug)),
    ...shops.map((shop) => route('r', shop, shop.region)),
    ...groupCars(cars).map((car) => route('car', car, car.slug)),
  ]
}

export const GET = async ({ props }) =>
  new Response(await ogImage(props.kind, props.item), { headers: { 'Content-Type': 'image/png' } })

import { parseSize, sizeSlug } from '../lib/grade.js'

// ---- 고르기 ----

const wetGrades = (labels) => new Set(labels.map((l) => l.wet)).size
const rimOf = (size) => Number(size.split('R')[1])

// 빗길 등급이 셋 이상으로 갈린 타이어가 먼저다. 없는 주에만 둘로 갈린 타이어를 쓴다.
export function pickHero(tires) {
  const splits = tires.flatMap((tire) =>
    Object.entries(Object.groupBy(tire.labels, (l) => l.size))
      .map(([size, labels]) => ({ tire, size, labels, grades: wetGrades(labels) }))
      .filter((s) => s.grades > 1))
  const [best] = splits.sort((a, b) =>
    (b.grades > 2) - (a.grades > 2) ||
    b.tire.mentions4w - a.tire.mentions4w ||
    (a.tire === b.tire
      ? b.grades - a.grades || b.labels.length - a.labels.length || rimOf(a.size) - rimOf(b.size)
      : tires.indexOf(a.tire) - tires.indexOf(b.tire)))
  return best ? { tire: best.tire, size: best.size, labels: best.labels } : null
}

const readSize = (text) => {
  const [width, aspect, rim] = text.split(/[/R]/).map(Number)
  return { width, aspect, rim }
}
const writeSize = ({ width, aspect, rim }) => `${width}/${aspect}R${rim}`

export function nextChoices(sizes, { width, aspect }) {
  const all = sizes.map(readSize)
  const sameWidth = all.filter((s) => s.width === width)
  const values = (list, part) => [...new Set(list.map((s) => s[part]))].sort((a, b) => a - b)
  return {
    widths: values(all, 'width'),
    aspects: values(sameWidth, 'aspect'),
    rims: values(sameWidth.filter((s) => s.aspect === aspect), 'rim'),
  }
}

const nearest = (values, target) =>
  values.reduce((best, v) => (Math.abs(v - target) < Math.abs(best - target) ? v : best))

export function changeSize(sizes, from, part, value) {
  const size = { ...from, [part]: value }
  size.aspect = nearest(nextChoices(sizes, size).aspects, size.aspect)
  size.rim = nearest(nextChoices(sizes, size).rims, size.rim)
  return size
}

export const compareText = (counts) => `추천 타이어 ${counts.reduce((a, b) => a + b)}종 비교하기`

// ---- 숫자판 ----

const PARTS = { width: 'widths', aspect: 'aspects', rim: 'rims' }
const show = (part, value) => (part === 'rim' ? `R${value}` : `${value}`)

export function mountDial(root) {
  const link = root.querySelector('.dial-compare')
  const winter = document.querySelectorAll('.dial-winter, [data-tab="winter"]')
  const side = root.querySelector('.tire-size')
  const rotor = root.querySelector('.tire-rotor')
  const status = root.querySelector('.dial-status')
  const numbers = root.querySelectorAll('.dist-count')
  const wheels = [...root.querySelectorAll('[data-part]')]
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const sizes = root.dataset.sizes.split(' ')
  const counts = root.dataset.counts.split(' ').map((list) => list.split(',').map(Number)) // sizes와 같은 순서

  // 비교 화면에서 돌아오면 보던 규격에서 이어 고른다
  const passed = parseSize(location.hash.slice(1).replace(/-/g, ' '))
  let size = readSize(sizes.includes(passed) ? passed : root.dataset.size)
  let settled = size // 멈춘 뒤의 규격. 굴리는 동안 나머지 숫자는 여기서 가장 가까운 값을 찾는다
  let rolling // 손으로 굴리는 숫자판. 나머지는 고른 값을 따라간다
  let timer

  const middle = (wheel, option) => option.offsetTop + option.offsetHeight / 2 - wheel.clientHeight / 2
  const current = (wheel) => wheel.querySelector('[aria-selected="true"]')

  function draw() {
    const text = writeSize(size)
    const found = counts[sizes.indexOf(text)]
    const choices = nextChoices(sizes, size)
    side.textContent = text
    rotor.style.transform = `rotate(${size.width * 1.2 + size.aspect * 1.5 + size.rim * 9}deg)`
    numbers.forEach((el, i) => { el.textContent = found[i] })
    link.href = `/size/${sizeSlug(text)}/`
    winter.forEach((el) => { el.href = `/winter/#${sizeSlug(text)}` })
    link.textContent = compareText(found)
    wheels.forEach((wheel) => {
      const { part } = wheel.dataset
      const values = choices[PARTS[part]]
      if (wheel.dataset.values !== values.join()) {
        wheel.dataset.values = values.join()
        wheel.innerHTML = values.map((v) => `<div role="option" class="wheel-value" id="${part}-${v}" data-value="${v}">${show(part, v)}</div>`).join('')
      }
      for (const option of wheel.children) option.setAttribute('aria-selected', Number(option.dataset.value) === size[part])
      wheel.setAttribute('aria-activedescendant', `${part}-${size[part]}`)
      if (wheel !== rolling) wheel.scrollTop = middle(wheel, current(wheel))
    })
  }

  function settle() {
    if (!rolling) return
    rolling = undefined
    if (writeSize(size) === writeSize(settled)) return
    settled = size
    draw()
    status.textContent = `${writeSize(size)}, ${link.textContent}`
  }

  const later = () => {
    clearTimeout(timer)
    timer = setTimeout(settle, 160)
  }

  function choose(wheel, value) {
    if (rolling !== wheel) settle()
    rolling = wheel
    size = changeSize(sizes, settled, wheel.dataset.part, value)
    draw()
    later()
  }

  const rollTo = (wheel, option) => option &&
    wheel.scrollTo({ top: middle(wheel, option), behavior: reduced.matches ? 'auto' : 'smooth' })

  wheels.forEach((wheel) => {
    wheel.addEventListener('scroll', () => {
      const near = [...wheel.children].reduce((best, option) =>
        (Math.abs(middle(wheel, option) - wheel.scrollTop) < Math.abs(middle(wheel, best) - wheel.scrollTop) ? option : best))
      if (near !== current(wheel)) choose(wheel, Number(near.dataset.value))
      else if (rolling === wheel) later()
    }, { passive: true })
    wheel.addEventListener('click', (e) => rollTo(wheel, e.target.closest('[role="option"]')))
    wheel.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      const on = current(wheel)
      const to = { ArrowDown: on.nextElementSibling, ArrowUp: on.previousElementSibling, Home: wheel.firstElementChild, End: wheel.lastElementChild }
      if (!(e.key in to)) return
      e.preventDefault()
      if (!to[e.key]) return
      choose(wheel, Number(to[e.key].dataset.value))
      wheel.scrollTop = middle(wheel, current(wheel))
    })
  })

  draw()
  // 글꼴이 늦게 오거나 화면 폭이 바뀌면 자리를 다시 맞춘다
  addEventListener('resize', () => { if (!rolling) draw() })
}

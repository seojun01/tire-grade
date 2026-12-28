import { sizeSlug } from '../lib/grade.js'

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

// ---- 원호의 모양과 움직임 (SVG 단위, 도, 밀리초) ----

export const ARC = { width: 390, height: 146, cx: 195, cy: 310, textRadius: 234 }
const STEP = 16 // 값 사이 각도
const VISIBLE = 54 // 이보다 멀면 그리지 않는다
const DRAG_START = 6 // px
const MIN_FLING = 1.2 // 초당 칸
const FLING_TIME = 0.22 // 놓은 속도로 더 굴러가는 초

const clamp = (v, min, max) => Math.max(min, Math.min(max, v))
const pull = (over) => (over * 0.35) / (1 + over * 0.65) // 끝에서 당길수록 뻑뻑해진다

// ---- 다이얼 ----

const PARTS = {
  width: { choices: 'widths', label: '단면폭', object: '단면폭을', next: 'aspect' },
  aspect: { choices: 'aspects', label: '편평비', object: '편평비를', next: 'rim' },
  rim: { choices: 'rims', label: '휠 인치', object: '휠 인치를' },
}
const show = (part, value) => (part === 'rim' ? `R${value}` : `${value}`)

export function mountDial(root) {
  const stage = root.querySelector('.dial-stage')
  const rotor = root.querySelector('.dial-rotor')
  const values = root.querySelector('.dial-values')
  const hint = root.querySelector('.dial-hint')
  const link = root.querySelector('.dial-compare')
  const buttons = root.querySelectorAll('[data-part]')
  const readouts = document.querySelectorAll('[data-dial-size]')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const sizes = root.dataset.sizes.split(' ')

  let size = readSize(root.dataset.size)
  let settled = size // 멈춘 뒤의 규격. 굴리는 동안 뒤 항목은 여기서 가장 가까운 값을 찾는다
  let part = 'width'
  let next
  let options
  let pos // 가운데에 온 값의 순번 (소수)
  let goal
  let angle = 0
  let frame

  const last = () => options.length - 1

  function sync() {
    const { label, object } = PARTS[part]
    const text = writeSize(size)
    readouts.forEach((el) => { el.textContent = text })
    link.href = `/size/${sizeSlug(text)}/`
    buttons.forEach((button) => {
      const own = button.dataset.part
      button.setAttribute('aria-pressed', own === part)
      button.dataset.next = own === next
      button.querySelector('.dial-part-value').textContent = show(own, size[own])
    })
    stage.setAttribute('aria-label', `타이어 옆면 다이얼 ${label}`)
    stage.setAttribute('aria-valuemin', options[0])
    stage.setAttribute('aria-valuemax', options[last()])
    stage.setAttribute('aria-valuenow', size[part])
    stage.setAttribute('aria-valuetext', `${label} ${size[part]}, 전체 규격 ${text}`)
    hint.textContent = next
      ? `다음은 위 ${PARTS[next].label} 버튼을 눌러 맞춰 보세요`
      : last()
        ? `좌우로 밀거나 옆 숫자를 눌러 ${object} 맞추세요`
        : `이 조합에서는 ${label} ${show(part, size[part])}만 고를 수 있습니다`
  }

  function turn(to) {
    angle += (pos - to) * STEP
    pos = to
    rotor.setAttribute('transform', `rotate(${angle} ${ARC.cx} ${ARC.cy})`)
    const current = clamp(Math.round(pos), 0, last())
    ;[...values.children].forEach((el, i) => {
      const away = (i - pos) * STEP
      el.toggleAttribute('hidden', Math.abs(away) > VISIBLE)
      el.toggleAttribute('data-current', i === current)
      el.setAttribute('transform', `rotate(${away} ${ARC.cx} ${ARC.cy})`)
      el.style.setProperty('--away', Math.abs(i - pos)) // 크기와 밝기는 dial.css가 정한다
    })
    if (options[current] !== size[part]) {
      size = changeSize(sizes, settled, part, options[current])
      sync()
    }
  }

  function choose(newPart) {
    cancelAnimationFrame(frame)
    drag = undefined
    settled = size
    part = newPart
    next = undefined
    options = nextChoices(sizes, size)[PARTS[part].choices]
    values.innerHTML = options
      .map((v) => `<g class="dial-value"><text><textPath href="#dial-arc" startOffset="50%">${show(part, v)}</textPath></text></g>`)
      .join('')
    pos = goal = options.indexOf(size[part])
    turn(pos)
    sync()
  }

  function settle() {
    if (writeSize(size) !== writeSize(settled)) next = PARTS[part].next
    settled = size
    sync()
  }

  function glide(to, ms, done) {
    cancelAnimationFrame(frame)
    const from = pos
    let start
    const step = (now) => {
      start ??= now
      const p = Math.min(1, (now - start) / ms)
      turn(p < 1 ? from + (to - from) * (1 - (1 - p) ** 3) : to)
      if (p < 1) frame = requestAnimationFrame(step)
      else done()
    }
    frame = requestAnimationFrame(step)
  }

  function rollTo(index, ms, overshoot = 0) {
    goal = clamp(index, 0, last())
    if (reduced.matches) {
      cancelAnimationFrame(frame)
      turn(goal)
      settle()
    } else if (overshoot) {
      glide(goal + overshoot, 110, () => glide(goal, 230, settle))
    } else {
      glide(goal, ms ?? clamp(180 + Math.abs(goal - pos) * 55, 180, 520), settle)
    }
  }

  function release(speed) {
    const target = pos + speed * FLING_TIME
    if (pos < 0 || pos > last()) rollTo(Math.round(pos), 240)
    else if (Math.abs(speed) < MIN_FLING) rollTo(Math.round(pos), 200)
    else if (target < 0 || target > last()) rollTo(Math.round(target), 0, clamp(speed * 0.025, -0.32, 0.32))
    else rollTo(Math.round(target), clamp(240 + Math.abs(Math.round(target) - pos) * 65, 240, 540))
  }

  let drag // { id, x, y, pos, moved, trail }

  const pxPerStep = () =>
    ARC.textRadius * ((STEP * Math.PI) / 180) * (stage.clientWidth / ARC.width)

  stage.addEventListener('pointerdown', (e) => {
    if (drag || e.button !== 0) return
    cancelAnimationFrame(frame)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pos, moved: false, trail: [{ x: e.clientX, t: e.timeStamp }] }
  })

  stage.addEventListener('pointermove', (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x
    if (!drag.moved) {
      if (Math.abs(dx) < DRAG_START) return
      drag.moved = true
      stage.setPointerCapture(e.pointerId)
    }
    const to = drag.pos - dx / pxPerStep()
    turn(to < 0 ? -pull(-to) : to > last() ? last() + pull(to - last()) : to)
    drag.trail.push({ x: e.clientX, t: e.timeStamp })
    while (drag.trail.length > 2 && e.timeStamp - drag.trail[0].t > 100) drag.trail.shift()
  })

  function drop(e) {
    if (drag?.id !== e.pointerId) return
    const { y, moved, trail } = drag
    drag = undefined
    if (moved) {
      const [from, to] = [trail[0], trail.at(-1)]
      const seconds = (to.t - from.t) / 1000
      const held = e.timeStamp - to.t > 80 // 멈췄다 놓으면 굴러가지 않는다
      release(held || seconds < 0.005 ? 0 : (from.x - to.x) / seconds / pxPerStep())
    } else if (e.type === 'pointerup' && Math.abs(e.clientY - y) < 8) {
      const box = stage.getBoundingClientRect()
      const unit = ARC.width / box.width
      const away = Math.atan2((e.clientX - box.left) * unit - ARC.cx, ARC.cy - (e.clientY - box.top) * unit)
      rollTo(Math.round(pos + (away * 180) / Math.PI / STEP))
    } else {
      release(0) // 구르던 다이얼을 짚고 페이지를 넘겨도 값 사이에 멈추지 않는다
    }
  }
  stage.addEventListener('pointerup', drop)
  stage.addEventListener('pointercancel', drop)

  stage.addEventListener('keydown', (e) => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    const to = { Home: 0, End: last() }[e.key] ?? goal + by
    if (Number.isNaN(to)) return
    e.preventDefault()
    const beyond = to < 0 || to > last()
    rollTo(to, 210, beyond ? by * 0.18 : 0)
  })

  buttons.forEach((button) => button.addEventListener('click', () => choose(button.dataset.part)))
  choose(part)
}

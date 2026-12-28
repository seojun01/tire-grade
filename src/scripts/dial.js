import { sizeSlug } from '../lib/grade.js'
import { showCounts } from './dist.js'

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

// ---- 원호의 모양과 움직임 (SVG 단위, 도, 밀리초) ----

export const ARC = { width: 390, height: 176, cx: 195, cy: 310, textRadius: 234 }
const STEP = 16 // 값 사이 각도
const VISIBLE = 54 // 이보다 멀면 그리지 않는다
const DRAG_START = 6 // px
const MIN_FLING = 1.2 // 초당 칸
const FLING_TIME = 0.22 // 놓은 속도로 더 굴러가는 초

const clamp = (v, min, max) => Math.max(min, Math.min(max, v))

// 놓은 속도로 더 굴러갈 칸 수. 느리거나 끝을 넘겨 당긴 상태면 굴러가지 않는다
const flingSteps = (pos, speed, last) =>
  pos < 0 || pos > last || Math.abs(speed) < MIN_FLING ? 0 : speed * FLING_TIME

export const releaseIndex = ({ pos, speed, cancelled, settled, last }) =>
  cancelled ? settled : clamp(Math.round(pos + flingSteps(pos, speed, last)), 0, last)

const pull = (over) => (over * 0.35) / (1 + over * 0.65) // 끝에서 당길수록 뻑뻑해진다

// ---- 다이얼 ----

const PARTS = {
  width: { choices: 'widths', label: '단면폭', next: 'aspect' },
  aspect: { choices: 'aspects', label: '편평비', next: 'rim' },
  rim: { choices: 'rims', label: '휠 인치' },
}
const show = (part, value) => (part === 'rim' ? `R${value}` : `${value}`)

export function mountDial(root) {
  const stage = root.querySelector('.dial-stage')
  const rotor = root.querySelector('.dial-rotor')
  const values = root.querySelector('.dial-values')
  const hint = root.querySelector('.dial-hint')
  const status = root.querySelector('.dial-status')
  const link = root.querySelector('.dial-compare')
  const buttons = root.querySelectorAll('[data-part]')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const sizes = root.dataset.sizes.split(' ')
  const counts = root.dataset.counts.split(' ').map((list) => list.split(',').map(Number)) // sizes와 같은 순서

  let size = readSize(root.dataset.size)
  let settled = size // 멈춘 뒤의 규격. 굴리는 동안 뒤 항목은 여기서 가장 가까운 값을 찾는다
  let part = 'width'
  let next
  let options
  let pos // 가운데에 온 값의 순번 (소수)
  let goal
  let angle = 0
  let announce = false
  let frame

  const last = () => options.length - 1

  function sync() {
    const { label } = PARTS[part]
    const text = writeSize(size)
    const found = counts[sizes.indexOf(text)]
    showCounts(root, found)
    link.textContent = compareText(found)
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
      ? `다음은 ${PARTS[next].label}, 위 숫자를 누르세요`
      : last()
        ? `밀어서 ${label} 맞추기`
        : `이 조합의 ${label} 값은 ${show(part, size[part])}뿐입니다`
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
    announce = false
    settled = size
    part = newPart
    next = undefined
    options = nextChoices(sizes, size)[PARTS[part].choices]
    values.innerHTML = options
      .map((v) => `<g class="dial-value"><g transform="translate(${ARC.cx} ${ARC.cy - ARC.textRadius})"><text><textPath href="#dial-arc" startOffset="50%">${show(part, v)}</textPath></text></g></g>`)
      .join('')
    pos = goal = options.indexOf(size[part])
    turn(pos)
    sync()
  }

  function settle() {
    if (writeSize(size) !== writeSize(settled)) next = PARTS[part].next
    settled = size
    sync()
    if (announce) status.textContent = stage.getAttribute('aria-valuetext')
    announce = false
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

  function release(speed, cancelled) {
    const index = releaseIndex({ pos, speed, cancelled, settled: options.indexOf(settled[part]), last: last() })
    if (cancelled) return rollTo(index)
    const run = flingSteps(pos, speed, last())
    const beyond = run && (pos + run < 0 || pos + run > last())
    const ms = run ? clamp(240 + Math.abs(index - pos) * 65, 240, 540) : 200
    rollTo(index, ms, beyond ? clamp(speed * 0.025, -0.32, 0.32) : 0)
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
    if (e.pointerType === 'mouse' && !e.buttons) return drop(e) // 다이얼 밖에서 버튼을 뗐다
    const dx = e.clientX - drag.x
    if (!drag.moved) {
      if (Math.abs(dx) < DRAG_START || Math.abs(dx) <= Math.abs(e.clientY - drag.y)) return
      drag.moved = true
      stage.setPointerCapture(e.pointerId)
    }
    const to = drag.pos - dx / pxPerStep()
    turn(to < 0 ? -pull(-to) : to > last() ? last() + pull(to - last()) : to)
    drag.trail.push({ x: e.clientX, t: e.timeStamp })
    while (drag.trail.length > 2 && e.timeStamp - drag.trail[0].t > 100) drag.trail.shift()
  })

  function trailSpeed(trail, now) {
    const from = trail[0]
    const to = trail[trail.length - 1]
    const seconds = (to.t - from.t) / 1000
    const held = now - to.t > 80 // 멈췄다 놓으면 굴러가지 않는다
    return held || seconds < 0.005 ? 0 : (from.x - to.x) / seconds / pxPerStep()
  }

  function drop(e) {
    if (drag?.id !== e.pointerId) return
    const { y, moved, trail } = drag
    const lifted = e.type === 'pointerup'
    drag = undefined
    if (lifted && !moved && Math.abs(e.clientY - y) < 8) {
      const box = stage.getBoundingClientRect()
      const unit = ARC.width / box.width
      const away = Math.atan2((e.clientX - box.left) * unit - ARC.cx, ARC.cy - (e.clientY - box.top) * unit)
      rollTo(Math.round(pos + (away * 180) / Math.PI / STEP))
    } else {
      release(lifted && moved ? trailSpeed(trail, e.timeStamp) : 0, e.type === 'pointercancel')
    }
  }
  stage.addEventListener('pointerup', drop)
  stage.addEventListener('pointercancel', drop)

  const stepBy = (by) => rollTo(goal + by, 210, goal + by < 0 || goal + by > last() ? by * 0.18 : 0)

  stage.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]
    const to = { Home: 0, End: last() }[e.key]
    if (by) stepBy(by)
    else if (to !== undefined) rollTo(to, 210)
    else return
    e.preventDefault()
  })

  // 터치 화면 낭독기는 원호를 굴리지 못할 수 있어 숨은 버튼으로 옮기고 결과를 읽어준다
  root.querySelectorAll('[data-step]').forEach((button) => button.addEventListener('click', () => {
    status.textContent = ''
    announce = true
    stepBy(Number(button.dataset.step))
  }))

  buttons.forEach((button) => button.addEventListener('click', () => choose(button.dataset.part)))
  choose(part)
}

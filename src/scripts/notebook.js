import { parseSize, sizeSlug } from '../lib/grade.js'
import { verdict } from '../lib/measure.js'
import { MAX_DEPTH, addEntry, buildIcs, load, localDate, parseDepth, parseDot, reminders, rotationDue, save, wearPerMonth } from '../lib/notebook.js'

const DRAFT = 'tire-notebook-draft'

// 막힌 브라우저는 저장소를 읽으려는 것만으로 오류를 낸다
function open(name) {
  try {
    return window[name]
  } catch {
    return undefined
  }
}

export function mountNotebook(root) {
  const $ = (name) => root.querySelector(`[data-ref="${name}"]`)
  const [depthForm, tireForm, history, confirm, clear] = ['depth-form', 'tire-form', 'history', 'confirm', 'clear'].map($)
  const { front, rear } = depthForm.elements
  const { dot, size } = tireForm.elements
  const storage = open('localStorage')
  const drafts = open('sessionStorage')
  let state = load(storage)
  let remove // 확인을 기다리는 지우기

  function render() {
    const { entries } = state
    const last = entries[entries.length - 1]
    const today = localDate()

    $('blocked').hidden = state.ok
    $('size-now').textContent = state.size ?? ''
    root.querySelectorAll('[data-side]').forEach((box) => {
      const { side } = box.dataset
      const found = last && verdict(last[side])
      const wear = wearPerMonth(entries, side)
      box.dataset.zone = found?.zone ?? ''
      box.querySelector('.depth-mm').textContent = last ? `${last[side].toFixed(1)}mm` : '기록 없음'
      box.querySelector('.depth-zone').textContent = found?.label ?? ''
      box.querySelector('.depth-wear').textContent =
        wear === null ? '' : wear < 0.05 ? '한 달에 0.1mm 미만 닳음' : `한 달에 약 ${wear.toFixed(1)}mm 닳음`
    })
    $('rotate').hidden = !last || !rotationDue(last.front, last.rear)

    const events = reminders(entries, state.dot, today)
    events.forEach(({ id, date, when }) => {
      root.querySelector(`[data-when="${id}"]`).textContent = !date ? `${when} (DOT 필요)` : date <= today ? '지금 할 때' : date
    })
    // data: 주소는 앱 안의 브라우저에서도 받아진다. blob: 주소는 WKWebView에서 받지 못한다
    $('ics').href = `data:text/calendar;charset=utf-8,${encodeURIComponent(buildIcs(events.filter((e) => e.date >= today)))}`

    const known = state.size && tireForm.dataset.sizes.split(' ').includes(state.size)
    $('size-unknown').hidden = !state.size || known
    $('size-unknown').textContent = `${state.size}: 공단 자료에서 확인 안 됨. 타이어 옆면을 다시 확인해 주세요`
    $('size-known').hidden = !known
    if (known) {
      $('size-link').href = `/size/${sizeSlug(state.size)}/`
      $('size-link').textContent = `${state.size} 비교하기`
    }
    const fresh = [...$('new').querySelectorAll('[data-sizes]')]
    fresh.forEach((item) => { item.hidden = !item.dataset.sizes.split(' ').includes(state.size) })
    $('new').hidden = fresh.every((item) => item.hidden)

    closeConfirm()
    $('empty').hidden = entries.length > 0
    clear.hidden = !entries.length
    history.replaceChildren(...[...entries].reverse().map((entry) => {
      const row = document.createElement('li')
      const text = document.createElement('span')
      const button = document.createElement('button')
      text.textContent = `${entry.date} 앞 ${entry.front.toFixed(1)} · 뒤 ${entry.rear.toFixed(1)}mm`
      button.type = 'button'
      button.textContent = '지우기'
      button.setAttribute('aria-label', `${entry.date} 기록 지우기`)
      button.addEventListener('click', () => ask(row, button, `${entry.date} 기록을 지울까요?`, (e) => e.date !== entry.date))
      row.append(text, button)
      return row
    }))
  }

  // 다른 탭에서 바꾼 기록을 덮어쓰지 않도록 저장하기 직전의 값을 고친다
  const refresh = () => { if (state.ok) state = load(storage) }

  function update(change) {
    refresh()
    Object.assign(state, change(state))
    state.ok = save(storage, state)
    render()
  }

  function ask(place, button, text, keep) {
    remove = { button, keep }
    $('confirm-text').textContent = text
    place.append(confirm)
    confirm.hidden = false
    $('confirm-no').focus()
  }

  function closeConfirm() {
    remove = undefined
    confirm.hidden = true
    $('clear-box').after(confirm)
  }

  clear.addEventListener('click', () => ask($('clear-box'), clear, '깊이 기록을 모두 지울까요? 되돌릴 수 없습니다.', () => false))
  $('confirm-no').addEventListener('click', () => {
    const { button } = remove
    closeConfirm()
    button.focus()
  })
  $('confirm-yes').addEventListener('click', () => {
    const { keep } = remove
    update(({ entries }) => ({ entries: entries.filter(keep) }))
    $('history-title').focus()
  })

  function showErrors(errors, message) {
    for (const [input, text] of errors) {
      input.setAttribute('aria-invalid', Boolean(text))
      root.querySelector(`#${input.getAttribute('aria-describedby').split(' ').pop()}`).textContent = text
    }
    message.textContent = ''
    const wrong = errors.find(([, text]) => text)
    wrong?.[0].focus()
    return Boolean(wrong)
  }

  const saved = (text) => (state.ok ? text : '이 브라우저에서는 저장되지 않습니다')

  depthForm.addEventListener('submit', (e) => {
    e.preventDefault()
    const entry = { date: localDate(), front: parseDepth(front.value), rear: parseDepth(rear.value) }
    const text = `앞과 뒤에 0부터 ${MAX_DEPTH}까지 숫자를 적으세요. 예: 5.2`
    const bad = [front, rear].filter((input) => entry[input.name] === null)
    // 두 칸이 안내문 하나를 함께 쓰므로 틀린 칸을 뒤에 둔다
    if (showErrors([front, rear].sort((a, b) => bad.includes(a) - bad.includes(b)).map((input) => [input, bad.includes(input) ? text : '']), $('depth-status'))) return
    refresh()
    const again = state.entries.some((old) => old.date === entry.date)
    update(({ entries }) => ({ entries: addEntry(entries, entry) }))
    if (state.ok) {
      depthForm.reset()
      keepDraft()
    }
    $('depth-status').textContent = saved(again ? '오늘 기록을 새 값으로 바꿨습니다' : '저장했습니다')
  })

  tireForm.addEventListener('submit', (e) => {
    e.preventDefault()
    const made = parseDot(dot.value)
    const parsed = parseSize(size.value)
    if (showErrors([
      [dot, dot.value.trim() && !made ? '01~53주와 연도를 적으세요. 오늘보다 뒤의 주는 적을 수 없습니다. 예: 3524' : ''],
      [size, size.value.trim() && !parsed ? '225/55R17처럼 적으세요.' : ''],
    ], $('tire-status'))) return
    update(() => ({ dot: made && dot.value.trim().slice(-4), size: parsed }))
    showTire()
    $('tire-status').textContent = saved('저장했습니다')
  })

  function showTire() {
    dot.value = state.dot ?? ''
    size.value = state.size ?? ''
  }

  // 앞을 적고 뒤를 재러 다녀와도 앞의 값이 남게 한다
  function keepDraft() {
    try {
      drafts.setItem(DRAFT, JSON.stringify([front.value, rear.value]))
    } catch {
      // 없어도 직접 적을 수 있다
    }
  }

  function readDraft() {
    try {
      const values = JSON.parse(drafts.getItem(DRAFT)).map(String)
      ;[front, rear].forEach((input, i) => { input.value = parseDepth(values[i]) ?? '' })
    } catch {
      // 적다 만 값이 없다
    }
  }

  depthForm.addEventListener('input', keepDraft)

  // 다른 페이지가 넘긴 값은 칸에 넣기만 하고 저장하지 않는다
  function readHash() {
    const passed = new URLSearchParams(location.hash.slice(1))
    const depth = parseDepth(passed.get('depth') ?? '')
    const passedSize = parseSize(passed.get('size') ?? '')
    if (passedSize && !state.size) {
      size.value = passedSize
      $('tire-status').textContent = `보던 규격 ${passedSize}을 넣었습니다. 저장을 눌러야 적힙니다`
    }
    if (depth !== null) {
      $('offer').hidden = false
      $('offer-text').textContent = `마모 자로 잰 ${depth.toFixed(1)}mm는 어느 타이어인가요?`
      root.querySelectorAll('[data-fill]').forEach((button) => button.addEventListener('click', () => {
        const input = depthForm.elements[button.dataset.fill]
        input.value = depth.toFixed(1)
        keepDraft()
        $('offer').hidden = true
        const other = input === front ? rear : front
        ;(other.value ? depthForm.querySelector('button') : other).focus()
      }))
    }
    if (location.hash) window.history.replaceState(null, '', location.pathname)
  }

  // 열어 둔 채 날이 바뀌었거나 다른 탭에서 기록을 고쳤을 때
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return
    refresh()
    render()
  })

  showTire()
  readDraft()
  readHash()
  render()
}

import { VERDICTS, judge, startPpm } from '../lib/measure.js'

const STORE = 'measure-calibration'

const clamp = (v, min, max) => Math.max(min, Math.min(max, v))

// 같은 글을 다시 넣으면 화면 낭독기가 되풀이해 읽을 수 있다
const say = (el, text) => { if (el.textContent !== text) el.textContent = text }

// 이 셋 중 하나라도 바뀌면 맞춰 둔 자를 믿을 수 없다
const zoom = () => Math.round(visualViewport.scale * 100) / 100
const screenKey = () => [document.documentElement.clientWidth, devicePixelRatio, zoom()].join(' ')

export function mountMeasure(root) {
  const $ = (name) => root.querySelector(`[data-ref="${name}"]`)
  const [notice, calibrate, sizeRange, sizeHint, stage, confirm, saveNote] =
    ['notice', 'calibrate', 'size-range', 'size-hint', 'stage', 'confirm', 'save-note'].map($)
  const [gauge, handle, depthRange, readout, record] = ['gauge', 'handle', 'depth-range', 'readout', 'record'].map($)
  const [left, result, median, medianNote, label, text, low, reset, compare, notebook] =
    ['left', 'result', 'median', 'median-note', 'label', 'text', 'low', 'reset', 'compare', 'notebook'].map($)
  const trialButtons = [...root.querySelectorAll('[data-trial]')]
  const bands = [...root.querySelectorAll('.band')]
  const shapes = [...root.querySelectorAll('[data-shape-pick]')]
  const limits = [Number(sizeRange.min), Number(sizeRange.max)]
  const maxDepth = Number(depthRange.max)
  const depthSteps = root.querySelectorAll('[data-depth-step]')
  // 폰을 눕혀도 짧은 쪽이 폰의 폭이다
  const shortSide = Math.min(document.documentElement.clientWidth, screen.width, screen.height)

  let saved = load() // { ppm: 맞춘 1mm의 px, screen: 맞출 때의 화면 }
  let ppm = saved ? saved.ppm : startPpm(shortSide, matchMedia('(pointer: coarse)').matches)
  let editing = false
  let adjusted // 틀을 움직였을 때의 화면. 움직이지 않은 크기는 확인할 수 없다
  let depth = null
  let trials = [null, null, null]
  let active = 0 // 적을 회차. 셋을 다 재면 -1이고, 회차를 직접 눌러야 고칠 수 있다

  function load() {
    try {
      const value = JSON.parse(localStorage.getItem(STORE))
      const ok = Number.isFinite(value.ppm) && value.ppm >= limits[0] && value.ppm <= limits[1]
      return ok && typeof value.screen === 'string' ? value : null
    } catch {
      return null // 막힌 저장소이거나 깨진 값
    }
  }

  function render() {
    const screen = screenKey()
    const zoomed = zoom() !== 1
    const ready = !editing && !zoomed && saved?.screen === screen
    const done = ready && trials.every((t) => t !== null)

    say(notice, zoomed
      ? '화면을 확대해서 지금은 자가 맞지 않습니다. 확대를 풀고 재세요.'
      : saved && !ready && !editing ? '화면 폭이나 확대 비율이 바뀌었습니다. 다시 맞춰 주세요.' : '')
    calibrate.hidden = ready
    gauge.hidden = !ready

    if (ready) ppm = saved.ppm // 다시 맞추다 만 크기로 자를 그리지 않는다
    sizeRange.value = ppm
    confirm.disabled = zoomed || adjusted !== screen
    root.style.setProperty('--ppm', ppm)
    root.style.setProperty('--depth', depth ?? 0)
    depthRange.value = depth ?? 0
    depthRange.setAttribute('aria-valuetext', `${(depth ?? 0).toFixed(1)}mm`)
    readout.textContent = `${(depth ?? 0).toFixed(1)}mm`
    const locked = active < 0
    depthRange.disabled = locked
    depthSteps.forEach((button) => { button.disabled = locked })
    handle.toggleAttribute('hidden', locked)
    record.disabled = locked || depth === null
    record.textContent = locked ? '세 번 다 쟀습니다' : `${active + 1}회 값으로 적기`
    trialButtons.forEach((button, i) => {
      button.setAttribute('aria-pressed', i === active)
      button.querySelector('.trial-value').textContent = trials[i] === null ? '아직' : `${trials[i].toFixed(1)}mm`
    })

    const remaining = trials.filter((t) => t === null).length
    say(left, remaining ? `같은 타이어에서 ${remaining}번 더 재면 결과가 나옵니다.` : '한 값만 고치려면 위에서 그 회차를 누르세요.')
    result.hidden = compare.hidden = notebook.hidden = !done
    const found = done ? judge(trials) : null
    const again = found?.zone === 'again'
    reset.toggleAttribute('data-done', done)
    reset.textContent = done && !again ? '다른 타이어 재기' : '처음부터 재기'
    root.classList.toggle('has-result', done && !again)
    if (!done) return
    const { mm } = found
    result.dataset.zone = found.zone
    say(medianNote, `${again ? '잰 값' : '가운데 값'} (${[...trials].sort((a, b) => a - b).map((t) => t.toFixed(1)).join(' · ')})`)
    say(median, again ? '' : `${mm.toFixed(1)}mm`)
    say(label, found.label)
    say(text, found.text)
    say(low, found.low ?? '')
    bands.forEach((band, i) => band.toggleAttribute('data-active', VERDICTS[i].upTo === found.upTo))
    compare.hidden = again || found.zone === 'ok'
    notebook.hidden = again
    if (again) return
    root.style.setProperty('--tread', Math.min(mm, 8))
    notebook.href = `/notebook/#depth=${mm.toFixed(1)}`
  }

  function watchPixelRatio() {
    matchMedia(`(-webkit-device-pixel-ratio: ${devicePixelRatio})`).addEventListener('change', () => {
      render()
      watchPixelRatio()
    }, { once: true })
  }

  function setPpm(value) {
    ppm = clamp(Math.round(value * 100) / 100, ...limits)
    adjusted = screenKey()
    render()
  }

  function setDepth(value) {
    depth = clamp(Math.round(value * 10) / 10, 0, maxDepth)
    render()
  }

  function startTrials() {
    trials = [null, null, null]
    active = 0
    depth = null
  }

  sizeRange.addEventListener('input', () => setPpm(Number(sizeRange.value)))
  depthRange.addEventListener('input', () => setDepth(Number(depthRange.value)))
  root.querySelectorAll('[data-size-step]').forEach((b) => b.addEventListener('click', () => setPpm(ppm + Number(b.dataset.sizeStep))))
  shapes.forEach((b) => b.addEventListener('click', () => {
    shapes.forEach((other) => other.setAttribute('aria-pressed', other === b))
    stage.dataset.shape = b.dataset.shapePick
    sizeHint.textContent = b.dataset.hint
  }))
  depthSteps.forEach((b) => b.addEventListener('click', () => setDepth((depth ?? 0) + Number(b.dataset.depthStep))))

  confirm.addEventListener('click', () => {
    if (adjusted !== screenKey()) return render()
    if (saved?.ppm !== ppm) startTrials() // 다른 크기의 자로 잰 값은 섞지 않는다
    saved = { ppm, screen: adjusted }
    adjusted = undefined
    editing = false
    saveNote.textContent = ''
    try {
      localStorage.setItem(STORE, JSON.stringify(saved))
    } catch {
      saveNote.textContent = '이 브라우저에서는 저장되지 않습니다. 다음에 열면 다시 맞춰 주세요.'
    }
    render()
    $('gauge-title').focus()
  })

  $('recalibrate').addEventListener('click', () => {
    editing = true
    adjusted = screenKey()
    render()
    sizeRange.focus()
  })

  trialButtons.forEach((button, i) => button.addEventListener('click', () => {
    active = i
    depth = trials[i]
    render()
  }))

  record.addEventListener('click', () => {
    const recorded = active
    trials[recorded] = depth
    active = trials.indexOf(null)
    if (active >= 0) depth = null
    render()
    // 누른 단추가 꺼지므로 다음에 쓸 곳으로 초점을 옮긴다
    const next = active < 0 ? trialButtons[recorded] : depthRange
    next.focus({ preventScroll: true })
  })

  reset.addEventListener('click', () => {
    startTrials()
    render()
    $('gauge-title').focus()
  })

  // 손잡이는 누른 자리로 뛰지 않고 움직인 만큼만 선을 옮긴다
  let drag
  handle.addEventListener('pointerdown', (e) => {
    if (drag || e.button !== 0) return
    drag = { id: e.pointerId, y: e.clientY, depth: depth ?? 0 }
    handle.setPointerCapture(e.pointerId)
  })
  handle.addEventListener('pointermove', (e) => {
    if (drag?.id === e.pointerId) setDepth(drag.depth + (e.clientY - drag.y) / ppm)
  })
  handle.addEventListener('lostpointercapture', () => { drag = undefined })

  addEventListener('resize', render)
  watchPixelRatio()
  visualViewport.addEventListener('resize', render)
  document.addEventListener('visibilitychange', render)
  render()
}

// 주소의 #ruler, #look으로 방법을 고른다. 뒤로 가기로도 고르는 화면에 돌아온다
export function mountWays(root) {
  const titles = { choose: '.choose h2', look: '#limit-title' }

  function show() {
    const way = location.hash.slice(1)
    root.dataset.way = ['ruler', 'look'].includes(way) ? way : 'choose'
  }

  addEventListener('hashchange', () => {
    show()
    const title = root.querySelector(titles[root.dataset.way] ?? '.ruler-way > section:not([hidden]) h2')
    title.focus({ preventScroll: true })
    scrollTo({ top: 0, behavior: 'instant' })
  })
  show()
}

export function mountRain(button) {
  let audio

  function stop() {
    audio?.close()
    audio = undefined
    button.textContent = '빗소리 듣기'
  }

  function play() {
    audio = new AudioContext()
    const noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate)
    const samples = noise.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    const source = new AudioBufferSourceNode(audio, { buffer: noise, loop: true })
    const rain = new BiquadFilterNode(audio, { type: 'bandpass', frequency: 2500, Q: 0.4 })
    const volume = new GainNode(audio, { gain: 0.15 })
    source.connect(rain).connect(volume).connect(audio.destination)
    source.start()
    button.textContent = '빗소리 멈추기'
  }

  button.addEventListener('click', () => (audio ? stop() : play()))
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop() })
}

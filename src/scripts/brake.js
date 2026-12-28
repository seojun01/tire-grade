import { MAX_MS, MIN_MS, validReaction, waitMs } from '../lib/brake.js'

const SAY = {
  idle: ['출발', '앞차 브레이크등이 켜지면 바로 누르세요'],
  wait: ['', '앞차를 보세요'],
  go: ['', '브레이크!'],
  early: ['다시', '아직 켜지지 않았습니다'],
  guess: ['다시', '너무 빠릅니다. 불빛을 보고 누르세요'],
  late: ['다시', '놓쳤습니다'],
  done: ['다시', '내 반응'],
}

export function mountBrake(root) {
  const scene = root.querySelector('.scene')
  const [button, say, time] = ['button', 'say', 'time'].map((ref) => root.querySelector(`[data-ref="${ref}"]`))
  let state = 'idle'
  let timer
  let litAt

  function set(next, ms) {
    clearTimeout(timer)
    state = next
    root.dataset.state = next
    ;[button.textContent, say.textContent] = SAY[next]
    time.textContent = ms ? `${(ms / 1000).toFixed(2)}초` : ''
  }

  function light() {
    set('go')
    litAt = Infinity
    // 불이 실제로 그려진 다음부터 잰다
    requestAnimationFrame(() => requestAnimationFrame((now) => { litAt = now }))
    timer = setTimeout(() => set('late'), MAX_MS)
  }

  function press(at) {
    if (state === 'wait') return set('early')
    if (state !== 'go') {
      set('wait')
      timer = setTimeout(light, waitMs())
      return
    }
    const ms = at - litAt
    set(validReaction(ms) ? 'done' : ms < MIN_MS ? 'guess' : 'late', validReaction(ms) && ms)
  }

  // 손가락과 마우스는 닿는 순간에, 키보드와 화면 낭독기는 click으로 받는다
  scene.addEventListener('pointerdown', (e) => { if (e.isPrimary && !e.button) press(e.timeStamp) })
  scene.addEventListener('click', (e) => { if (!e.detail) press(e.timeStamp) })
  // 다른 창을 보는 동안 켜진 불은 세지 않는다
  document.addEventListener('visibilitychange', () => { if (document.hidden && ['wait', 'go'].includes(state)) set('idle') })
  set('idle')
}

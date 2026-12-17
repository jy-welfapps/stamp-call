// 基本は Web Audio で合成して鳴らす（オフラインでも鳴る）
// 猫の鳴き声だけは、public/sounds/meow.mp3 があれば本物の録音を使う（なければ合成音）
// iPad の Safari は、画面を一度タップしないと音が出ない → unlockAudio() をボタンの中で呼ぶ
let ctx = null

// 猫の鳴き声の録音（効果音ラボ。無料・クレジット不要）。読み込めない時は合成音
// みすず側（押した時・先生が見た時）＝2番、職員側の通知＝1番を2回（12/17 ユーザー）
const MEOW_FILES = { child: 'meow-child.mp3', staff: 'meow-staff.mp3' }
const meowBufs = {}
let meowLoading = false
function loadMeows() {
  if (meowLoading || !ctx) return
  meowLoading = true
  Object.entries(MEOW_FILES).forEach(([k, f]) => {
    fetch(`${import.meta.env.BASE_URL}sounds/${f}`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('no file'))))
      .then((ab) => new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)))
      .then((buf) => { meowBufs[k] = buf })
      .catch(() => { /* ファイルがない時は合成音のまま */ })
  })
}

/** 録音を鳴らして、鳴り終わる時刻を返す */
function sampleAt(buf, t, vol = 1) {
  const src = ctx.createBufferSource(); src.buffer = buf
  const g = ctx.createGain(); g.gain.value = vol
  src.connect(g).connect(ctx.destination); src.start(t)
  return t + buf.duration
}

export function unlockAudio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)()
    loadMeows()
    if (ctx.state === 'suspended') ctx.resume()
    // 無音を一瞬鳴らして解錠
    const o = ctx.createOscillator(); const g = ctx.createGain()
    g.gain.value = 0; o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.01)
  } catch (e) { /* 音が使えない端末 */ }
}

export function audioReady() {
  return !!ctx && ctx.state === 'running'
}

function tone(freq, start, dur, vol = 0.25, type = 'sine') {
  const o = ctx.createOscillator(); const g = ctx.createGain()
  o.type = type; o.frequency.value = freq
  g.gain.setValueAtTime(0.0001, ctx.currentTime + start)
  g.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + start + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur)
  o.connect(g).connect(ctx.destination)
  o.start(ctx.currentTime + start); o.stop(ctx.currentTime + start + dur + 0.05)
}

/** 児童側：送った時のやさしい音（ド・ミ・ソ） */
export function playSent() {
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume()
  tone(523, 0, 0.35, 0.2); tone(659, 0.12, 0.35, 0.2); tone(784, 0.24, 0.5, 0.2)
}

/**
 * 猫の鳴き声（「にゃ〜お」）を合成する。録音ファイルは使わない
 * 声の高さを上げてから下げ、口の形（フォルマント）を「み→あ→お」と動かす
 * c: AudioContext（OfflineAudioContext でも可）、t0: 開始時刻、len: 長さ（秒）
 */
export function meowInto(c, t0 = 0, len = 0.75, vol = 0.35, pitch = 1) {
  const T = (x) => t0 + x * len
  const out = c.createGain()
  out.gain.setValueAtTime(0.0001, T(0))
  out.gain.exponentialRampToValueAtTime(vol, T(0.12))
  out.gain.setValueAtTime(vol, T(0.6))
  out.gain.exponentialRampToValueAtTime(0.0001, T(1))
  out.connect(c.destination)

  const src = c.createOscillator(); src.type = 'sawtooth'
  const f = src.frequency
  f.setValueAtTime(520 * pitch, T(0))
  f.linearRampToValueAtTime(820 * pitch, T(0.3))
  f.linearRampToValueAtTime(760 * pitch, T(0.6))
  f.linearRampToValueAtTime(480 * pitch, T(1))
  // 少しゆらす（ビブラート）
  const lfo = c.createOscillator(); const lg = c.createGain()
  lfo.frequency.value = 6; lg.gain.value = 12 * pitch
  lfo.connect(lg).connect(f)

  // 口の形：F1・F2 の2つのフィルター
  const formants = [
    { q: 6, gain: 1.0, path: [[0, 400], [0.25, 900], [0.6, 850], [1, 500]] },
    { q: 8, gain: 0.6, path: [[0, 2300], [0.25, 1500], [0.6, 1200], [1, 850]] },
  ]
  formants.forEach(({ q, gain, path }) => {
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = q
    path.forEach(([x, hz], i) => i === 0 ? bp.frequency.setValueAtTime(hz, T(x)) : bp.frequency.linearRampToValueAtTime(hz, T(x)))
    const g = c.createGain(); g.gain.value = gain
    src.connect(bp).connect(g).connect(out)
  })
  src.start(T(0)); lfo.start(T(0)); src.stop(T(1) + 0.05); lfo.stop(T(1) + 0.05)
}

/** 児童側：猫モードで押した時の音（にゃ〜お） */
export function playMeow() {
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume()
  if (meowBufs.child) { sampleAt(meowBufs.child, ctx.currentTime); return }
  meowInto(ctx, ctx.currentTime, 0.75, 0.9, 1)
}

/** 児童側：猫モードで「せんせいが みたよ」の音（短く高い にゃっ・にゃっ） */
export function playMeowSeen() {
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume()
  if (meowBufs.child) { sampleAt(meowBufs.child, ctx.currentTime); return }
  meowInto(ctx, ctx.currentTime, 0.32, 0.75, 1.25)
  meowInto(ctx, ctx.currentTime + 0.4, 0.32, 0.75, 1.25)
}

/** 児童側：「せんせいが みたよ」の音 */
export function playSeen() {
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume()
  tone(784, 0, 0.25, 0.18); tone(1047, 0.15, 0.45, 0.18)
}

/** 職員側：届いた時の目立つ音（ピンポン×2） */
export function playIncoming() {
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume()
  tone(880, 0, 0.4, 0.35, 'triangle'); tone(660, 0.35, 0.6, 0.35, 'triangle')
  tone(880, 1.0, 0.4, 0.35, 'triangle'); tone(660, 1.35, 0.6, 0.35, 'triangle')
}

/** 職員側：猫のスタンプが届いた時の音（にゃ〜お×2。ピンポンと同じくらい目立つように） */
export function playIncomingMeow() {
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume()
  if (meowBufs.staff) {
    // 職員側は目立つように2回
    const end = sampleAt(meowBufs.staff, ctx.currentTime)
    sampleAt(meowBufs.staff, end + 0.3)
    return
  }
  meowInto(ctx, ctx.currentTime, 0.75, 0.9, 1)
  meowInto(ctx, ctx.currentTime + 1.0, 0.75, 0.9, 1)
}

export function vibrate(pattern) {
  try { if (navigator.vibrate) navigator.vibrate(pattern) } catch (e) { /* 非対応 */ }
}

/** 児童側：小さなオルゴールの音（BGMのように聞き流せる大きさ）。押した時 */
export function playSoft() {
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume()
  // ド・ミ・ソ・ド を、やわらかく小さく
  ;[[1047, 0], [1319, 0.18], [1568, 0.36], [2093, 0.56]].forEach(([f, t]) => bell(f, t, 1.2, 0.05))
}

/** 児童側：小さなオルゴールの音。先生が「みた」を押した時（2音だけ） */
export function playSoftSeen() {
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume()
  bell(1568, 0, 1.0, 0.045); bell(2093, 0.22, 1.2, 0.045)
}

// オルゴールっぽい音：すぐ鳴って、ゆっくり消える（倍音を少し足す）
function bell(freq, start, dur, vol) {
  const t0 = ctx.currentTime + start
  ;[[1, 1], [2, 0.25], [3, 0.08]].forEach(([m, a]) => {
    const o = ctx.createOscillator(); const g = ctx.createGain()
    o.type = 'sine'; o.frequency.value = freq * m
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(vol * a, t0 + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    o.connect(g).connect(ctx.destination); o.start(t0); o.stop(t0 + dur + 0.05)
  })
}

/** 職員側：猫のスタンプ（みすず）が届いた時の「チャララーン」。達成の音。耳に痛くないよう、やわらかい音で中くらいの大きさ */
export function playIncomingFanfare() {
  if (!ctx) return
  if (ctx.state === 'suspended') ctx.resume()
  // チャ・ラ・ラ・ラーン（ソ・ド・ミ・ソ→最後に和音を伸ばす）
  ;[[784, 0], [1047, 0.11], [1319, 0.22]].forEach(([f, t]) => bell(f, t, 0.5, 0.12))
  ;[[1568, 0.36], [1319, 0.36], [1047, 0.36]].forEach(([f, t]) => bell(f, t, 1.6, 0.09))
}

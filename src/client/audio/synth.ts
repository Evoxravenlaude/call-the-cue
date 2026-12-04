/**
 * Web Audio synth.
 *
 * All sound is generated in code — no audio files.
 * Call `resumeAudio()` once from a user gesture before playing anything.
 */

let ctx: AudioContext | undefined

/** Lazily create (or return) the shared AudioContext. */
function getCtx(): AudioContext {
  if (!ctx) ctx = new AudioContext()
  return ctx
}

/** Must be called from a user-gesture handler to unlock audio on iOS/Safari. */
export function resumeAudio(): void {
  const c = getCtx()
  if (c.state === 'suspended') void c.resume()
}

export function isMuted(): boolean {
  return _muted
}

let _muted = false
let masterGain: GainNode | undefined

function getMaster(): GainNode {
  const c = getCtx()
  if (!masterGain) {
    masterGain = c.createGain()
    masterGain.gain.value = _muted ? 0 : 1
    masterGain.connect(c.destination)
  }
  return masterGain
}

export function setMuted(muted: boolean): void {
  _muted = muted
  if (masterGain) masterGain.gain.value = muted ? 0 : 1
}

export function toggleMute(): boolean {
  setMuted(!_muted)
  return _muted
}

// ─── Continuous backgrounds ───────────────────────────────────────────────────

let murmurNode: AudioBufferSourceNode | undefined
let murmurGain: GainNode | undefined
let humNode: OscillatorNode | undefined
let humGain: GainNode | undefined

/** Start the house murmur (filtered noise) and lighting hum. */
export function startAmbience(): void {
  const c = getCtx()
  const master = getMaster()

  // House murmur — white noise filtered to a low wash
  if (!murmurNode) {
    const bufLen = c.sampleRate * 2
    const buf = c.createBuffer(1, bufLen, c.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1
    }
    const src = c.createBufferSource()
    src.buffer = buf
    src.loop = true

    const lpf = c.createBiquadFilter()
    lpf.type = 'lowpass'
    lpf.frequency.value = 300
    lpf.Q.value = 0.5

    const hpf = c.createBiquadFilter()
    hpf.type = 'highpass'
    hpf.frequency.value = 80

    murmurGain = c.createGain()
    murmurGain.gain.value = 0.04

    src.connect(hpf)
    hpf.connect(lpf)
    lpf.connect(murmurGain)
    murmurGain.connect(master)
    src.start()
    murmurNode = src
  }

  // Lighting hum — low sine at 120 Hz (double mains)
  if (!humNode) {
    const osc = c.createOscillator()
    osc.type = 'sine'
    osc.frequency.value = 120

    humGain = c.createGain()
    humGain.gain.value = 0.012

    osc.connect(humGain)
    humGain.connect(master)
    osc.start()
    humNode = osc
  }
}

export function stopAmbience(): void {
  murmurNode?.stop()
  humNode?.stop()
  murmurNode = undefined
  humNode = undefined
  murmurGain = undefined
  humGain = undefined
}

// ─── Cue sounds ───────────────────────────────────────────────────────────────

/** Soft click on every GO press. */
export function playClick(): void {
  const c = getCtx()
  const now = c.currentTime
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = 'sine'
  osc.frequency.value = 1200
  g.gain.setValueAtTime(0.15, now)
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04)
  osc.connect(g)
  g.connect(getMaster())
  osc.start(now)
  osc.stop(now + 0.04)
}

/** Train whistle — two-tone descending. */
function playWhistle(): void {
  const c = getCtx()
  const now = c.currentTime
  const master = getMaster()
  for (const [freq, delay] of [
    [880, 0],
    [660, 0.12],
  ] as [number, number][]) {
    const osc = c.createOscillator()
    const g = c.createGain()
    osc.type = 'sawtooth'
    osc.frequency.value = freq
    g.gain.setValueAtTime(0, now + delay)
    g.gain.linearRampToValueAtTime(0.08, now + delay + 0.05)
    g.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.5)
    osc.connect(g)
    g.connect(master)
    osc.start(now + delay)
    osc.stop(now + delay + 0.55)
  }
}

/** Wind gust — filtered noise swell. */
function playWind(): void {
  const c = getCtx()
  const now = c.currentTime
  const bufLen = c.sampleRate
  const buf = c.createBuffer(1, bufLen, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  src.buffer = buf
  const bpf = c.createBiquadFilter()
  bpf.type = 'bandpass'
  bpf.frequency.value = 600
  bpf.Q.value = 0.8
  const g = c.createGain()
  g.gain.setValueAtTime(0, now)
  g.gain.linearRampToValueAtTime(0.18, now + 0.3)
  g.gain.exponentialRampToValueAtTime(0.0001, now + 1.0)
  src.connect(bpf)
  bpf.connect(g)
  g.connect(getMaster())
  src.start(now)
  src.stop(now + 1.05)
}

/** Bell — decaying sine stack. */
function playBell(): void {
  const c = getCtx()
  const now = c.currentTime
  const master = getMaster()
  for (const [freq, amp] of [
    [880, 0.18],
    [1320, 0.12],
    [2200, 0.06],
  ] as [number, number][]) {
    const osc = c.createOscillator()
    const g = c.createGain()
    osc.type = 'sine'
    osc.frequency.value = freq
    g.gain.setValueAtTime(amp, now)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.0)
    osc.connect(g)
    g.connect(master)
    osc.start(now)
    osc.stop(now + 2.1)
  }
}

/** Bench creak — short noise transient. */
function playCreak(): void {
  const c = getCtx()
  const now = c.currentTime
  const bufLen = Math.floor(c.sampleRate * 0.15)
  const buf = c.createBuffer(1, bufLen, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < bufLen; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.3))
  }
  const src = c.createBufferSource()
  src.buffer = buf
  const lpf = c.createBiquadFilter()
  lpf.type = 'lowpass'
  lpf.frequency.value = 400
  const g = c.createGain()
  g.gain.value = 0.3
  src.connect(lpf)
  lpf.connect(g)
  g.connect(getMaster())
  src.start(now)
}

/** Birds — short chirp bursts. */
function playBirds(): void {
  const c = getCtx()
  const master = getMaster()
  for (let i = 0; i < 3; i++) {
    const now = c.currentTime + i * 0.18
    const osc = c.createOscillator()
    const g = c.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(2400 + Math.random() * 400, now)
    osc.frequency.linearRampToValueAtTime(
      3200 + Math.random() * 400,
      now + 0.08,
    )
    g.gain.setValueAtTime(0, now)
    g.gain.linearRampToValueAtTime(0.07, now + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.1)
    osc.connect(g)
    g.connect(master)
    osc.start(now)
    osc.stop(now + 0.12)
  }
}

/** Train passing — doppler-ish sweep. */
function playTrain(): void {
  const c = getCtx()
  const now = c.currentTime
  const bufLen = c.sampleRate
  const buf = c.createBuffer(1, bufLen, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  src.buffer = buf
  const bpf = c.createBiquadFilter()
  bpf.type = 'bandpass'
  bpf.frequency.setValueAtTime(800, now)
  bpf.frequency.linearRampToValueAtTime(300, now + 1.0)
  bpf.Q.value = 2
  const g = c.createGain()
  g.gain.setValueAtTime(0, now)
  g.gain.linearRampToValueAtTime(0.22, now + 0.2)
  g.gain.setValueAtTime(0.22, now + 0.6)
  g.gain.exponentialRampToValueAtTime(0.0001, now + 1.0)
  src.connect(bpf)
  bpf.connect(g)
  g.connect(getMaster())
  src.start(now)
  src.stop(now + 1.05)
}

/** Map sfx name → play function. */
export function playSfx(sfx: string): void {
  switch (sfx) {
    case 'whistle':
      playWhistle()
      break
    case 'wind':
      playWind()
      break
    case 'bell':
      playBell()
      break
    case 'creak':
      playCreak()
      break
    case 'birds':
      playBirds()
      break
    case 'train':
      playTrain()
      break
    default:
      break
  }
}

/** Static burst — phantom cue fires itself. */
export function playStaticBurst(): void {
  const c = getCtx()
  const now = c.currentTime
  const bufLen = Math.floor(c.sampleRate * 0.12)
  const buf = c.createBuffer(1, bufLen, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  src.buffer = buf
  const hpf = c.createBiquadFilter()
  hpf.type = 'highpass'
  hpf.frequency.value = 2000
  const g = c.createGain()
  g.gain.setValueAtTime(0.25, now)
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12)
  src.connect(hpf)
  hpf.connect(g)
  g.connect(getMaster())
  src.start(now)
  src.stop(now + 0.14)
}

/** Applause scaled by score 0–100. */
export function playApplause(score: number): void {
  const c = getCtx()
  const master = getMaster()
  const intensity = Math.max(0.05, score / 100)
  // Layer 3 noise bursts at slightly different times
  for (let layer = 0; layer < 3; layer++) {
    const start = c.currentTime + layer * 0.08
    const duration = 2.5 + score * 0.02
    const bufLen = Math.floor(c.sampleRate * duration)
    const buf = c.createBuffer(1, bufLen, c.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1
    const src = c.createBufferSource()
    src.buffer = buf
    const lpf = c.createBiquadFilter()
    lpf.type = 'lowpass'
    lpf.frequency.value = 3000 + score * 20
    const g = c.createGain()
    const vol = intensity * (0.12 + layer * 0.04)
    g.gain.setValueAtTime(0, start)
    g.gain.linearRampToValueAtTime(vol, start + 0.3)
    g.gain.setValueAtTime(vol, start + duration - 0.6)
    g.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    src.connect(lpf)
    lpf.connect(g)
    g.connect(master)
    src.start(start)
    src.stop(start + duration + 0.05)
  }
}

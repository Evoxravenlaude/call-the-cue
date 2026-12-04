/**
 * DOM rendering for the booth view.
 *
 * All DOM writes go through here. The game loop calls these functions each
 * frame with the current PlayState.
 */

import type {Grade, TimelineCue} from '../../shared/engine/index.ts'
import type {PlayState} from './state.ts'

// ─── Light state → CSS class map ─────────────────────────────────────────────

const LIGHT_CLASSES: Record<string, string> = {
  default: 'light-default',
  firelight: 'light-firelight',
  warm: 'light-warm',
  bench: 'light-bench',
  dawn: 'light-dawn',
  cold: 'light-cold',
  bright: 'light-bright',
  ghostlight: 'light-ghostlight',
  warm2: 'light-warm',
  blackout: 'light-blackout',
}

function lightClass(state: string): string {
  return LIGHT_CLASSES[state] ?? 'light-default'
}

// ─── Grade display ────────────────────────────────────────────────────────────

const GRADE_LABEL: Record<Grade, string> = {
  perfect: 'PERFECT',
  good: 'GOOD',
  early: 'EARLY',
  late: 'LATE',
  missed: 'MISSED',
  decoy: 'NOT OURS',
}

const GRADE_CLASS: Record<Grade, string> = {
  perfect: 'grade-perfect',
  good: 'grade-good',
  early: 'grade-early',
  late: 'grade-late',
  missed: 'grade-late',
  decoy: 'grade-early',
}

// ─── Mood → emoji ─────────────────────────────────────────────────────────────

function moodEmoji(mood: number): string {
  if (mood >= 80) return '🤩'
  if (mood >= 60) return '😊'
  if (mood >= 40) return '😐'
  if (mood >= 20) return '😬'
  return '😬'
}

// ─── DOM refs (populated once) ────────────────────────────────────────────────

export interface BoothRefs {
  stageWindow: HTMLElement
  stageLights: HTMLElement
  curtain: HTMLElement
  scriptEl: HTMLElement
  headsetFeed: HTMLElement
  moodFill: HTMLElement
  moodEmoji: HTMLElement
  cueLightRing: HTMLElement
  gradeFlash: HTMLElement
  cueMarkerList: HTMLElement
}

export function getRefs(): BoothRefs {
  function q(id: string): HTMLElement {
    const el = document.getElementById(id)
    if (!el) throw new Error(`Missing DOM element #${id}`)
    return el
  }
  return {
    stageWindow: q('stage-window'),
    stageLights: q('stage-lights'),
    curtain: q('curtain'),
    scriptEl: q('script-display'),
    headsetFeed: q('headset-feed'),
    moodFill: q('mood-fill'),
    moodEmoji: q('mood-emoji'),
    cueLightRing: q('cue-light-ring'),
    gradeFlash: q('grade-flash'),
    cueMarkerList: q('cue-marker-list'),
  }
}

// ─── Render functions ─────────────────────────────────────────────────────────

let lastLightState = ''

export function renderStage(refs: BoothRefs, state: PlayState): void {
  // Light state transition
  if (state.lightState !== lastLightState) {
    const oldClass = lightClass(lastLightState)
    const newClass = lightClass(state.lightState)
    refs.stageLights.classList.remove(oldClass)
    refs.stageLights.classList.add(newClass)
    lastLightState = state.lightState
  }

  // Curtain
  if (state.curtainDown) {
    refs.curtain.classList.add('curtain-down')
  } else {
    refs.curtain.classList.remove('curtain-down')
  }
}

export function renderScript(refs: BoothRefs, state: PlayState): void {
  const words = state.timeline.words
  const currentIdx = state.wordIdx

  const html: string[] = []
  let currentLine = -1

  for (let i = 0; i < words.length; i++) {
    const w = words[i]
    if (w === undefined) continue

    // New line separator
    if (w.lineIndex !== currentLine) {
      if (currentLine >= 0) html.push('</span>')
      const ep = state.episode
      const lineData = ep.script[w.lineIndex]
      const speaker = lineData?.who ?? ''
      html.push(`<span class="script-line">`)
      html.push(`<span class="speaker">${speaker}</span> `)
      currentLine = w.lineIndex
    }

    const isCurrent = i === currentIdx
    const isPast = i < currentIdx

    // Cue marker before the word
    if (w.cueId !== undefined) {
      const def = state.episode.cues[w.cueId]
      if (def !== undefined) {
        const markerClass = def.decoy ? 'cue-marker decoy-marker' : 'cue-marker'
        html.push(`<span class="${markerClass}" data-cue="${w.cueId}">▸</span>`)
      }
    }

    let cls = 'word'
    if (isCurrent) cls += ' word-active'
    else if (isPast) cls += ' word-past'

    html.push(`<span class="${cls}">${escapeHtml(w.text)}</span> `)
  }

  if (currentLine >= 0) html.push('</span>')
  refs.scriptEl.innerHTML = html.join('')

  // Scroll active word into view
  const activeWord = refs.scriptEl.querySelector('.word-active')
  if (activeWord) {
    activeWord.scrollIntoView({block: 'nearest', behavior: 'smooth'})
  }
}

export function renderMood(refs: BoothRefs, mood: number): void {
  const pct = Math.max(0, Math.min(100, mood))
  refs.moodFill.style.width = `${pct}%`
  refs.moodEmoji.textContent = moodEmoji(mood)
}

export function renderCueLight(refs: BoothRefs, standby: boolean): void {
  if (standby) {
    refs.cueLightRing.classList.add('cue-light-active')
  } else {
    refs.cueLightRing.classList.remove('cue-light-active')
  }
}

export function renderGradeFlash(refs: BoothRefs, state: PlayState): void {
  const now = performance.now()
  if (state.lastGrade === undefined || now - state.lastGradeAt > 800) {
    refs.gradeFlash.textContent = ''
    refs.gradeFlash.className = 'grade-flash'
    return
  }
  refs.gradeFlash.textContent = GRADE_LABEL[state.lastGrade]
  refs.gradeFlash.className = `grade-flash ${GRADE_CLASS[state.lastGrade]} grade-visible`
}

/** Build the cue marker sidebar — called once at scene start. */
export function renderCueMarkers(refs: BoothRefs, cues: TimelineCue[]): void {
  refs.cueMarkerList.innerHTML = cues
    .map(c => {
      const cls = c.def.decoy
        ? 'cue-pill cue-pill-decoy'
        : c.def.phantom
          ? 'cue-pill cue-pill-phantom'
          : 'cue-pill'
      return `<li class="${cls}" data-cue="${c.id}">${c.def.label}</li>`
    })
    .join('')
}

/** Mark a cue pill as called (or missed). */
export function markCuePill(
  refs: BoothRefs,
  cueId: string,
  grade: Grade,
): void {
  const pill = refs.cueMarkerList.querySelector(`[data-cue="${cueId}"]`)
  if (pill) {
    pill.classList.add(`pill-${grade}`)
  }
}

// ─── Headset feed ─────────────────────────────────────────────────────────────

const MAX_HEADSET_LINES = 6

export function appendHeadset(
  refs: BoothRefs,
  from: string,
  text: string,
): void {
  const line = document.createElement('div')
  line.className = 'headset-line headset-new'
  line.innerHTML = `<span class="headset-from">${escapeHtml(from)}</span> <span class="headset-text">${escapeHtml(text)}</span>`
  refs.headsetFeed.appendChild(line)

  // Keep only the last N lines
  while (refs.headsetFeed.children.length > MAX_HEADSET_LINES) {
    refs.headsetFeed.removeChild(refs.headsetFeed.firstChild as Node)
  }

  // Animate in
  requestAnimationFrame(() => {
    line.classList.remove('headset-new')
  })
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

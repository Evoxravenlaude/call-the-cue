/**
 * game.ts — expanded game entry point.
 *
 * Orchestrates: pre-show → (calibration) → play → post-show → results.
 * Plays s1n1 end to end.
 */

import {loadEpisode} from '../shared/engine/index.ts'
import {s1n1} from '../shared/episodes/index.ts'
import {
  playApplause,
  resumeAudio,
  startAmbience,
  toggleMute,
} from './audio/synth.ts'
import type {ScoreTotals} from './booth/game-loop.ts'
import {startGameLoop} from './booth/game-loop.ts'
import {appendHeadset, getRefs} from './booth/render.ts'

// ─── Bootstrap ────────────────────────────────────────────────────────────────

const episode = loadEpisode(s1n1)

// DOM refs
const goBtn = document.getElementById('go-btn') as HTMLButtonElement
const muteBtn = document.getElementById('mute-btn') as HTMLButtonElement
const preshowScreen = document.getElementById('preshow-screen') as HTMLElement
const preshowLines = document.getElementById('preshow-lines') as HTMLElement
const preshowNext = document.getElementById('preshow-next') as HTMLButtonElement
const playScreen = document.getElementById('play-screen') as HTMLElement
const postshowScreen = document.getElementById('postshow-screen') as HTMLElement
const postshowLines = document.getElementById('postshow-lines') as HTMLElement
const postshowScore = document.getElementById('postshow-score') as HTMLElement
const postshowBadge = document.getElementById('postshow-badge') as HTMLElement
const situationEl = document.getElementById('situation') as HTMLElement

// Calibration offset: 0 until the player does the tap test (task 3)
const CALIB_MS = 0

// ─── Mute ─────────────────────────────────────────────────────────────────────

muteBtn.addEventListener('click', () => {
  resumeAudio()
  const nowMuted = toggleMute()
  muteBtn.textContent = nowMuted ? '🔇' : '🔊'
  muteBtn.setAttribute('aria-label', nowMuted ? 'Unmute' : 'Mute')
})

// ─── Pre-show ─────────────────────────────────────────────────────────────────

situationEl.textContent = episode.situation

const allPreshow = [...episode.preShow]
let preshowIdx = 0

function showNextPreshow(): void {
  if (preshowIdx >= allPreshow.length) {
    beginPlay()
    return
  }
  const line = allPreshow[preshowIdx++]
  if (line === undefined) {
    beginPlay()
    return
  }
  const item = document.createElement('div')
  item.className = 'preshow-line preshow-new'
  item.innerHTML = `<span class="preshow-from">${escapeHtml(line.from)}</span><span class="preshow-text">${escapeHtml(line.text)}</span>`
  preshowLines.appendChild(item)
  requestAnimationFrame(() => item.classList.remove('preshow-new'))

  // Update button label
  preshowNext.textContent =
    preshowIdx >= allPreshow.length ? 'Places, everyone →' : 'Next →'
}

preshowNext.addEventListener('click', () => {
  resumeAudio()
  showNextPreshow()
})

// Show first line immediately
showNextPreshow()

// ─── Play ─────────────────────────────────────────────────────────────────────

let cleanupLoop: (() => void) | undefined

function beginPlay(): void {
  preshowScreen.hidden = true
  playScreen.hidden = false

  startAmbience()

  const refs = getRefs()

  // Opening headset line
  appendHeadset(refs, 'SM', 'House is in. Standby.')
  appendHeadset(refs, 'LX · Tunde', 'LX standing by.')
  appendHeadset(refs, 'SND · Priya', 'Sound standing by.')

  cleanupLoop = startGameLoop(episode, CALIB_MS, goBtn, {
    onComplete(totals: ScoreTotals) {
      cleanupLoop?.()
      showPostshow(totals)
    },
  })
}

// ─── Post-show ────────────────────────────────────────────────────────────────

const GRADE_EMOJI: Record<string, string> = {
  perfect: '🟩',
  good: '🟨',
  early: '🟥',
  late: '🟥',
  missed: '🟥',
  decoy: '🟥',
}

function showPostshow(totals: ScoreTotals): void {
  playScreen.hidden = true
  postshowScreen.hidden = false

  playApplause(totals.score)

  postshowScore.textContent = `${totals.score}/100`
  postshowBadge.textContent = totals.grades
    .map(g => GRADE_EMOJI[g] ?? '⬜')
    .join('')

  const lines =
    totals.score >= episode.goodThreshold
      ? episode.postShow.good
      : episode.postShow.bad
  const always = episode.postShow.always

  for (const line of [...lines, ...always]) {
    const item = document.createElement('div')
    item.className = 'preshow-line'
    item.innerHTML = `<span class="preshow-from">${escapeHtml(line.from)}</span><span class="preshow-text">${escapeHtml(line.text)}</span>`
    postshowLines.appendChild(item)
  }

  if (totals.clueUnlocked) {
    const clueEl = document.createElement('div')
    clueEl.className = 'clue-unlocked'
    clueEl.innerHTML = `<span class="clue-icon">📄</span> <strong>${escapeHtml(episode.clue.title)}</strong><br>${escapeHtml(episode.clue.text)}`
    postshowLines.appendChild(clueEl)
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

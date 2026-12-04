/**
 * rAF game loop for the booth play screen.
 *
 * Owns the timeline playback, cue judging, and mood meter.
 * Calls render functions each frame and fires audio/callbacks on events.
 */

import type {
  CueCall,
  Episode,
  Grade,
  ScoreTotals,
} from '../../shared/engine/index.ts'
import {
  buildTimeline,
  computeTotals,
  decoyCall,
  GOOD_MS,
  judge,
  loadEpisode,
  MOOD_DELTA,
  missedCue,
  parseScript,
} from '../../shared/engine/index.ts'
import {
  playClick,
  playSfx,
  playStaticBurst,
  resumeAudio,
} from '../audio/synth.ts'
import {attachInput} from './input.ts'
import {
  appendHeadset,
  type BoothRefs,
  getRefs,
  markCuePill,
  renderCueLight,
  renderCueMarkers,
  renderGradeFlash,
  renderMood,
  renderScript,
  renderStage,
} from './render.ts'
import type {PlayState} from './state.ts'

// ─── Headset crew replies ─────────────────────────────────────────────────────

const STANDBY_REPLIES: Record<string, string> = {
  LX: 'LX standing by.',
  SQ: 'Sound standing by.',
  CUR: 'Flies standing by.',
}

function crewReplyFor(cueId: string): string {
  for (const prefix of ['LX', 'SQ', 'CUR']) {
    if (cueId.startsWith(prefix))
      return STANDBY_REPLIES[prefix] ?? 'Standing by.'
  }
  return 'Standing by.'
}

function goReplyFor(cueId: string): string {
  if (cueId.startsWith('LX')) return 'LX, go.'
  if (cueId.startsWith('SQ')) return 'Sound, go.'
  if (cueId.startsWith('CUR')) return 'Curtain, go.'
  return 'Go.'
}

// ─── Light states per cue ─────────────────────────────────────────────────────

function _lightStateForCue(
  cueId: string,
  episode: Episode,
): string | undefined {
  const def = episode.cues[cueId]
  if (def?.type === 'light') return def.state
  return undefined
}

// ─── Main loop ────────────────────────────────────────────────────────────────

export interface LoopCallbacks {
  onComplete(totals: ScoreTotals): void
}

export function startGameLoop(
  episode: Episode,
  calibMs: number,
  goBtn: HTMLElement,
  callbacks: LoopCallbacks,
): () => void {
  const refs = getRefs()
  const lines = parseScript(episode)
  const timeline = buildTimeline(episode, lines)

  const state: PlayState = {
    episode,
    timeline,
    startTime: performance.now(),
    calibMs,
    wordIdx: 0,
    cueIdx: 0,
    calls: [],
    input: 'idle',
    mood: 60,
    done: false,
    lastGrade: undefined,
    lastGradeAt: 0,
    curtainDown: false,
    lightState: 'default',
  }

  // Render cue sidebar once
  renderCueMarkers(refs, timeline.cues)

  let rafId = 0
  let detachInput: (() => void) | undefined

  // ── Input handlers ────────────────────────────────────────────────────────

  detachInput = attachInput(goBtn, {
    onStandby(_ts: number) {
      resumeAudio()
      if (state.done || state.input === 'standby') return
      state.input = 'standby'
      renderCueLight(refs, true)

      // Find the upcoming cue to announce standby for
      const nextCue = timeline.cues[state.cueIdx]
      if (nextCue && !nextCue.def.decoy) {
        appendHeadset(refs, 'SM', `Standby ${nextCue.id}.`)
        appendHeadset(
          refs,
          nextCue.def.type === 'sound' ? 'SND · Priya' : 'LX · Tunde',
          crewReplyFor(nextCue.id),
        )
      }
    },

    onGo(ts: number) {
      playClick()
      if (state.done) return

      const wasStandby = state.input === 'standby'
      state.input = 'idle'
      renderCueLight(refs, false)

      // Find the cue this GO might be for — look at ±GOOD_MS around current time
      const elapsed = ts - state.startTime
      const nextCue = timeline.cues[state.cueIdx]

      if (!nextCue) return

      if (nextCue.def.decoy) {
        // Player called a decoy — record it and penalise
        const result = decoyCall()
        recordCall(
          refs,
          state,
          nextCue.id,
          result,
          'SND · Priya',
          "That's not ours.",
        )
        // Advance past the decoy
        state.cueIdx++
        return
      }

      // Judge the call
      const result = judge(elapsed, nextCue.atMs, state.calibMs, {
        noStandby: !wasStandby,
      })

      recordCall(
        refs,
        state,
        nextCue.id,
        result,
        nextCue.def.type === 'sound' ? 'SND · Priya' : 'LX · Tunde',
        goReplyFor(nextCue.id),
      )

      // Fire cue effect
      fireCueEffect(refs, state, nextCue)

      state.cueIdx++
      checkDone(refs, state, callbacks)
    },
  })

  // ── rAF loop ──────────────────────────────────────────────────────────────

  function tick(): void {
    if (state.done) return

    const elapsed = performance.now() - state.startTime

    // Advance word pointer
    while (
      state.wordIdx < timeline.words.length - 1 &&
      (timeline.words[state.wordIdx + 1]?.atMs ?? Infinity) <= elapsed
    ) {
      state.wordIdx++
    }

    // Check for missed / auto-fired phantom cues
    while (state.cueIdx < timeline.cues.length) {
      const cue = timeline.cues[state.cueIdx]
      if (cue === undefined) break

      const deadline = cue.atMs + GOOD_MS

      if (elapsed < deadline) break // not yet past the window

      if (cue.def.decoy) {
        // Decoy passed — advance silently (player didn't call it, good)
        state.cueIdx++
        continue
      }

      if (cue.def.phantom) {
        // Phantom fires itself
        playStaticBurst()
        appendHeadset(refs, 'HEADSET', '…standby…')
        fireCueEffect(refs, state, cue)
        const result = missedCue()
        recordCall(refs, state, cue.id, result, '', '')
        state.cueIdx++
        checkDone(refs, state, callbacks)
        continue
      }

      // Missed normal cue
      const result = missedCue()
      recordCall(refs, state, cue.id, result, 'DIR · Mags', 'That was ours.')
      state.cueIdx++
      checkDone(refs, state, callbacks)
    }

    // Render
    renderScript(refs, state)
    renderStage(refs, state)
    renderMood(refs, state.mood)
    renderGradeFlash(refs, state)

    if (!state.done) {
      rafId = requestAnimationFrame(tick)
    }
  }

  rafId = requestAnimationFrame(tick)

  // Return cleanup
  return () => {
    cancelAnimationFrame(rafId)
    detachInput?.()
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function recordCall(
  refs: BoothRefs,
  state: PlayState,
  cueId: string,
  result: {grade: Grade; deltaMs: number},
  replyFrom: string,
  replyText: string,
): void {
  state.calls.push({cueId, result})
  state.mood = Math.max(0, Math.min(100, state.mood + MOOD_DELTA[result.grade]))
  state.lastGrade = result.grade
  state.lastGradeAt = performance.now()
  markCuePill(refs, cueId, result.grade)
  if (replyFrom && replyText) {
    appendHeadset(refs, replyFrom, replyText)
  }
}

function fireCueEffect(
  _refs: BoothRefs,
  state: PlayState,
  cue: {id: string; def: {type: string; sfx?: string; state?: string}},
): void {
  const {def} = cue
  if (def.type === 'sound' && def.sfx) {
    playSfx(def.sfx)
  }
  if (def.type === 'light' && def.state) {
    state.lightState = def.state
  }
  if (def.type === 'curtain') {
    state.curtainDown = true
  }
}

function checkDone(
  _refs: BoothRefs,
  state: PlayState,
  callbacks: LoopCallbacks,
): void {
  const callableCues = Object.values(state.episode.cues).filter(c => !c.decoy)
  const calledNonDecoy = state.calls.filter(
    c => !state.episode.cues[c.cueId]?.decoy,
  )

  if (calledNonDecoy.length < callableCues.length) return

  state.done = true

  // Pad any uncalled cues as missed
  const calledIds = new Set(state.calls.map(c => c.cueId))
  for (const [id, def] of Object.entries(state.episode.cues)) {
    if (!def.decoy && !calledIds.has(id)) {
      state.calls.push({cueId: id, result: missedCue()})
    }
  }

  const totals = computeTotals(state.calls, state.episode)
  callbacks.onComplete(totals)
}

export type {CueCall, ScoreTotals}
/** Exported for use by game.ts to load and validate the episode. */
export {loadEpisode}

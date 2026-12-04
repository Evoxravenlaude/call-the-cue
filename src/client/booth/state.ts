/**
 * Game state types shared across booth modules.
 */

import type {
  CueCall,
  Episode,
  Grade,
  Timeline,
  TimelineCue,
} from '../../shared/engine/index.ts'

export type Phase = 'preshow' | 'calibration' | 'playing' | 'postshow'

/** Standby/GO input state machine. */
export type InputState = 'idle' | 'standby'

/** One pending cue during play — the next uncalled, non-decoy cue. */
export interface PendingCue {
  cue: TimelineCue
  /** Whether the player has pressed standby for this cue. */
  standbyAt: number | undefined
}

export interface PlayState {
  episode: Episode
  timeline: Timeline
  /** performance.now() when the scene started. */
  startTime: number
  /** Calibration offset in ms. */
  calibMs: number
  /** Current word index being displayed (index into timeline.words). */
  wordIdx: number
  /** Index of the next cue to watch for (index into timeline.cues). */
  cueIdx: number
  /** Calls recorded so far. */
  calls: CueCall[]
  /** Current input state. */
  input: InputState
  /** Mood 0–100, starts at 60. */
  mood: number
  /** Whether all 6 cues have been settled. */
  done: boolean
  /** Grade of the last call, for brief feedback flash. */
  lastGrade: Grade | undefined
  /** Timestamp (perf.now) when lastGrade was set, for fade. */
  lastGradeAt: number
  /** Whether the curtain is down. */
  curtainDown: boolean
  /** Current light state string. */
  lightState: string
}

export interface CalibrationState {
  taps: number[]
  count: number
}

/**
 * Judging engine.
 *
 * Judges a single cue call and handles the phantom / decoy special cases.
 *
 * Timing windows (R2.4, R7.3–R7.5):
 *   Perfect : |delta| ≤ PERFECT_MS  (default 150 ms; Night 4 strict = 100 ms)
 *   Good    : |delta| ≤ GOOD_MS     (default 350 ms)
 *   Early   : delta < −GOOD_MS
 *   Late    : delta >  GOOD_MS
 *   Missed  : cue passed with no call
 *   Decoy   : player called a decoy cue
 *
 * No DOM, no Devvit, no window/document.
 */

import type {Grade, JudgeResult} from './types.ts'

/** Default timing windows in ms. */
export const PERFECT_MS = 150
export const GOOD_MS = 350

export interface JudgeOptions {
  /**
   * Override the Perfect window, e.g. 100 ms on Night 4.
   * Defaults to PERFECT_MS.
   */
  perfectMs?: number
  /**
   * Override the Good window.  Defaults to GOOD_MS.
   */
  goodMs?: number
  /**
   * When true the player pressed without a prior Standby, so the best
   * achievable grade is "good" (R2b.2).
   */
  noStandby?: boolean
}

/**
 * Judges a single cue call.
 *
 * @param callMs       Timestamp of the GO input (ms, from performance.now()).
 * @param cueMs        Scheduled timestamp of the cue (ms, from the timeline).
 * @param calibMs      Device latency offset to subtract (ms, from calibration).
 * @param opts         Optional window overrides and standby flag.
 */
export function judge(
  callMs: number,
  cueMs: number,
  calibMs: number,
  opts: JudgeOptions = {},
): JudgeResult {
  const perfectMs = opts.perfectMs ?? PERFECT_MS
  const goodMs = opts.goodMs ?? GOOD_MS

  // Positive = late, negative = early.
  const delta = callMs - calibMs - cueMs
  const abs = Math.abs(delta)

  let grade: Grade
  if (abs <= perfectMs && !opts.noStandby) {
    grade = 'perfect'
  } else if (abs <= goodMs) {
    grade = 'good'
  } else if (delta < 0) {
    grade = 'early'
  } else {
    grade = 'late'
  }

  return {grade, deltaMs: delta}
}

/**
 * Returns the result for a cue that was never called (the cue window closed).
 * Phantom cues that fire themselves still produce a "missed" for scoring if the
 * player never called them (the phantom fires, but the player gets no credit).
 */
export function missedCue(): JudgeResult {
  return {grade: 'missed', deltaMs: 0}
}

/**
 * Returns the result when the player calls a decoy cue (R7.5).
 */
export function decoyCall(): JudgeResult {
  return {grade: 'decoy', deltaMs: 0}
}

/**
 * Grade weights for score calculation (see totals.ts).
 */
export const GRADE_WEIGHT: Record<Grade, number> = {
  perfect: 1.0,
  good: 0.6,
  early: 0.0,
  late: 0.0,
  missed: 0.0,
  decoy: 0.0,
}

/**
 * Mood-meter deltas per grade (R2b.4 / design.md).
 */
export const MOOD_DELTA: Record<Grade, number> = {
  perfect: 8,
  good: 3,
  early: -6,
  late: -10,
  missed: -10,
  decoy: -6,
}

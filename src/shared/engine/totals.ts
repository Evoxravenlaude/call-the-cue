/**
 * Score totals.
 *
 * Converts a list of CueCalls (one per cue, in order) into a ScoreTotals.
 *
 * Formula (design.md):
 *   Perfect = 100 % of the cue's share
 *   Good    = 60 %
 *   Early / Late / Missed / Decoy = 0 %
 *   Score = sum of shares, rounded to the nearest whole number.
 *
 * Each non-decoy cue has an equal share: 100 / (number of callable cues).
 * Calling a decoy does not create an extra cue; it just scores 0 for that
 * accidental press and costs mood (handled by the client via MOOD_DELTA).
 *
 * No DOM, no Devvit, no window/document.
 */

import {GRADE_WEIGHT} from './judge.ts'
import type {CueCall, Episode, Grade, ScoreTotals} from './types.ts'

/**
 * Computes the final score for one scene.
 *
 * @param calls   One CueCall per real (non-decoy) cue, in cue order.
 *                If a cue was missed entirely, its grade should be 'missed'.
 *                Accidental decoy presses may also appear; they contribute 0.
 * @param episode The episode (used for the clue threshold).
 */
export function computeTotals(calls: CueCall[], episode: Episode): ScoreTotals {
  // Gather all grades in call order.
  const grades: Grade[] = calls.map(c => c.result.grade)

  // Count the callable (non-decoy) cues for share calculation.
  const callableCues = Object.values(episode.cues).filter(c => !c.decoy)
  const sharePerCue = callableCues.length > 0 ? 100 / callableCues.length : 0

  // Only score calls against real (non-decoy) cues.
  let rawScore = 0
  for (const call of calls) {
    const def = episode.cues[call.cueId]
    if (def?.decoy) continue // decoy presses don't get a share
    rawScore += GRADE_WEIGHT[call.result.grade] * sharePerCue
  }

  const score = Math.round(rawScore)

  return {
    score,
    grades,
    clueUnlocked: score >= episode.clue.threshold,
  }
}

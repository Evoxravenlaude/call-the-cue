/**
 * Timeline builder.
 *
 * Converts ParsedLines into a Timeline: every word gets an absolute `atMs`
 * offset from the start of the scene, and every cue word's timing is
 * mirrored into a TimelineCue entry.
 *
 * Timing rules (from design.md):
 *   - Base pace: 330 ms per word.
 *   - Word-length adjustment: +10 ms per character beyond 4 characters.
 *   - Inter-line pause: 600 ms after the last word of each line.
 *
 * No DOM, no Devvit, no window/document.
 */

import type {
  Episode,
  ParsedLine,
  Timeline,
  TimelineCue,
  TimelineWord,
} from './types.ts'

/** Base ms per word. */
const BASE_MS = 330
/** Extra ms per character beyond this length. */
const LONG_WORD_THRESHOLD = 4
/** Extra ms per character over the threshold. */
const EXTRA_MS_PER_CHAR = 10
/** Pause in ms between script lines. */
const INTER_LINE_MS = 600

/** Returns the duration of a single word in ms. */
function wordDurationMs(word: string): number {
  const extra =
    Math.max(0, word.length - LONG_WORD_THRESHOLD) * EXTRA_MS_PER_CHAR
  return BASE_MS + extra
}

/**
 * Builds the full timeline for an episode.
 *
 * @param episode  The validated episode (needed for cue definitions).
 * @param lines    Parsed lines from `parseScript`.
 */
export function buildTimeline(episode: Episode, lines: ParsedLine[]): Timeline {
  const words: TimelineWord[] = []
  const cues: TimelineCue[] = []

  let cursor = 0

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li]
    if (line === undefined) continue

    for (const word of line.words) {
      const tw: TimelineWord = {...word, atMs: cursor}
      words.push(tw)

      // If this word has a cue, record the cue at the same time.
      if (word.cueId !== undefined) {
        const def = episode.cues[word.cueId]
        if (def !== undefined) {
          cues.push({id: word.cueId, def, atMs: cursor})
        }
      }

      cursor += wordDurationMs(word.text)
    }

    // Add inter-line pause after every line except the last.
    if (li < lines.length - 1) {
      cursor += INTER_LINE_MS
    }
  }

  // Duration = cursor (the moment after the last word finishes).
  const durationMs = cursor

  return {words, cues, durationMs}
}

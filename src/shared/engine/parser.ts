/**
 * [[ID]] script parser.
 *
 * Converts the raw script lines (each containing embedded [[CUE_ID]] markers)
 * into ParsedLine arrays where each word knows its position and any attached
 * cue ID.
 *
 * No DOM, no Devvit, no window/document.
 */

import type {Episode, ParsedLine, ScriptWord} from './types.ts'

/**
 * Parses one raw line into an ordered list of ScriptWords.
 *
 * A marker is "attached to the next word": the word immediately following
 * `[[ID]]` in the text carries that cue ID.
 *
 * Example:
 *   "Light a [[LX1]]fire, at least."
 *   → ["Light", "a", "fire,"(*LX1), "at", "least."]
 */
function parseLine(raw: string, lineIndex: number): ScriptWord[] {
  type Segment = {text: string; cueId?: string}
  const segments: Segment[] = []

  let last = 0
  let pendingCue: string | undefined

  // Collect non-marker text and markers in order using matchAll.
  for (const m of raw.matchAll(/\[\[([A-Z0-9]+)\]\]/g)) {
    const before = raw.slice(last, m.index).trim()
    if (before) segments.push({text: before})
    const markerCueId = m[1]
    if (markerCueId !== undefined) {
      pendingCue = markerCueId
    }
    last = (m.index ?? 0) + m[0].length
  }

  const tail = raw.slice(last).trim()
  if (tail) {
    segments.push({text: tail, cueId: pendingCue})
    pendingCue = undefined
  }
  // If pendingCue remains unattached (marker at end of line with no word after),
  // it will be ignored — episodes should not do this.

  // Split each segment into individual words.
  const words: ScriptWord[] = []
  let wordIndex = 0
  for (const seg of segments) {
    const tokens = seg.text.split(/\s+/).filter(Boolean)
    for (let i = 0; i < tokens.length; i++) {
      const word: ScriptWord = {
        text: tokens[i] ?? '',
        lineIndex,
        wordIndex,
        // The cue attaches to the first word of the segment after the marker.
        ...(i === 0 && seg.cueId !== undefined ? {cueId: seg.cueId} : {}),
      }
      words.push(word)
      wordIndex++
    }
  }

  return words
}

/**
 * Parses all script lines in an episode into ParsedLines.
 */
export function parseScript(episode: Episode): ParsedLine[] {
  return episode.script.map((raw, lineIndex) => ({
    who: raw.who,
    words: parseLine(raw.line, lineIndex),
  }))
}

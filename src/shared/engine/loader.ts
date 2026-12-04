/**
 * Episode loader and validator.
 * Validates the episode JSON shape and returns a typed Episode.
 * No DOM, no Devvit, no window/document.
 */

import type {Episode, RawCueDef} from './types.ts'

/** Thrown when an episode file fails validation. */
export class EpisodeValidationError extends Error {
  readonly episodeId: string

  constructor(episodeId: string, message: string) {
    super(`[${episodeId}] ${message}`)
    this.name = 'EpisodeValidationError'
    this.episodeId = episodeId
  }
}

function fail(id: string, msg: string): never {
  throw new EpisodeValidationError(id, msg)
}

/**
 * Counts non-decoy cues whose IDs appear in the script text.
 * The spec requires exactly 6 callable (non-decoy) cues.
 */
function countCallableCues(cues: Record<string, RawCueDef>): number {
  return Object.values(cues).filter(c => !c.decoy).length
}

/** Returns all [[ID]] markers found in the script text. */
function markersInScript(
  script: Array<{who: string; line: string}>,
): Set<string> {
  const found = new Set<string>()
  for (const row of script) {
    for (const m of row.line.matchAll(/\[\[([A-Z0-9]+)\]\]/g)) {
      const id = m[1]
      if (id !== undefined) found.add(id)
    }
  }
  return found
}

/**
 * Validates and returns the episode.  Throws `EpisodeValidationError` for any
 * structural problem.
 *
 * Rules:
 *  - Every [[ID]] in the script must have a cue definition.
 *  - Every cue definition must be referenced by exactly one [[ID]] marker.
 *  - Exactly 6 non-decoy cues.
 *  - The last non-phantom/non-decoy cue must be of type "curtain".
 */
export function loadEpisode(raw: unknown): Episode {
  if (typeof raw !== 'object' || raw === null) {
    throw new EpisodeValidationError('unknown', 'episode must be a JSON object')
  }

  const ep = raw as Record<string, unknown>
  const id = typeof ep.id === 'string' ? ep.id : 'unknown'

  if (typeof ep.season !== 'number') fail(id, '"season" must be a number')
  if (typeof ep.night !== 'number') fail(id, '"night" must be a number')
  if (typeof ep.title !== 'string') fail(id, '"title" must be a string')
  if (typeof ep.situation !== 'string') fail(id, '"situation" must be a string')
  if (typeof ep.mechanic !== 'string') fail(id, '"mechanic" must be a string')
  if (!Array.isArray(ep.script)) fail(id, '"script" must be an array')
  if (
    typeof ep.cues !== 'object' ||
    ep.cues === null ||
    Array.isArray(ep.cues)
  ) {
    fail(id, '"cues" must be an object')
  }

  const cues = ep.cues as Record<string, RawCueDef>

  // Check all [[ID]] markers have definitions.
  const usedIds = markersInScript(
    ep.script as Array<{who: string; line: string}>,
  )
  for (const usedId of usedIds) {
    if (!(usedId in cues))
      fail(id, `cue [[${usedId}]] in script has no definition`)
  }

  // Check all cue definitions are referenced.
  for (const cueId of Object.keys(cues)) {
    if (!usedIds.has(cueId))
      fail(id, `cue definition "${cueId}" is not used in the script`)
  }

  // Exactly 6 non-decoy cues.
  const callableCount = countCallableCues(cues)
  if (callableCount !== 6) {
    fail(id, `expected 6 non-decoy cues, found ${callableCount}`)
  }

  // Last normal (non-phantom, non-decoy) cue must be curtain.
  const normalCueIds = Object.entries(cues)
    .filter(([, def]) => !def.phantom && !def.decoy)
    .map(([cueId]) => cueId)

  // Find the last normal cue in script order.
  const scriptLines = ep.script as Array<{who: string; line: string}>
  let lastNormalCueId: string | undefined
  for (const row of scriptLines) {
    for (const m of row.line.matchAll(/\[\[([A-Z0-9]+)\]\]/g)) {
      const mid = m[1]
      if (mid !== undefined && normalCueIds.includes(mid)) lastNormalCueId = mid
    }
  }
  if (
    lastNormalCueId === undefined ||
    cues[lastNormalCueId]?.type !== 'curtain'
  ) {
    fail(id, 'the last non-phantom, non-decoy cue must be of type "curtain"')
  }

  return raw as Episode
}

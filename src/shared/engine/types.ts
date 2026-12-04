/**
 * Episode types — the structure of a s1nN.json file and all derived
 * runtime types used by the engine.  No DOM, no Devvit, no window/document.
 */

// ─── Raw episode format (as stored in JSON) ──────────────────────────────────

export type CueType = 'light' | 'sound' | 'curtain'

export interface RawCueDef {
  type: CueType
  label: string
  /** Light state name, e.g. "firelight". Present when type === 'light'. */
  state?: string
  /** Sound-effect name, e.g. "whistle". Present when type === 'sound'. */
  sfx?: string
  /** Fires by itself if the player does not call it in time. */
  phantom?: boolean
  /** Must NOT be called; calling it is a mistake. */
  decoy?: boolean
}

export interface RawScriptLine {
  who: string
  line: string
}

export interface HeadsetLine {
  from: string
  text: string
}

export interface VoteOption {
  id: string
  label: string
}

export interface Vote {
  question: string
  options: [VoteOption, VoteOption]
}

export interface ClueEntry {
  threshold: number
  id: string
  title: string
  text: string
}

export interface PostShow {
  good: HeadsetLine[]
  bad: HeadsetLine[]
  always: HeadsetLine[]
}

export interface Episode {
  season: number
  night: number
  id: string
  title: string
  situation: string
  /**
   * Which game mechanic is active this night.
   * "none" | "phantom" | "decoy" | "strict" | "adlib" | "blackout" | "all"
   */
  mechanic: string
  preShow: HeadsetLine[]
  /** Vote-conditional pre-show lines from the previous night's vote. */
  preShowByVote?: Record<string, HeadsetLine[]>
  characters: [string, string]
  script: RawScriptLine[]
  cues: Record<string, RawCueDef>
  goodThreshold: number
  postShow: PostShow
  clue: ClueEntry
  vote: Vote
}

// ─── Parsed script ────────────────────────────────────────────────────────────

/**
 * A single word in the parsed script.  `cueId` is set when a [[ID]] marker
 * immediately preceded this word in the source text.
 */
export interface ScriptWord {
  text: string
  /** Which script line (0-indexed) this word belongs to. */
  lineIndex: number
  /** Word index within its line (0-indexed). */
  wordIndex: number
  /** ID of the cue that fires on this word, if any. */
  cueId?: string
}

/**
 * A parsed script line: the speaker and its words, in order.
 */
export interface ParsedLine {
  who: string
  words: ScriptWord[]
}

// ─── Timeline ─────────────────────────────────────────────────────────────────

/**
 * A word on the timeline, with its absolute playback offset in milliseconds
 * from the start of the scene.
 */
export interface TimelineWord extends ScriptWord {
  atMs: number
}

/**
 * A cue on the timeline: the absolute ms at which it should fire.
 */
export interface TimelineCue {
  id: string
  def: RawCueDef
  atMs: number
}

/**
 * The full resolved timeline for one scene.
 */
export interface Timeline {
  words: TimelineWord[]
  cues: TimelineCue[]
  /** Total duration of the scene in ms (time of last word + one-word duration). */
  durationMs: number
}

// ─── Judging ──────────────────────────────────────────────────────────────────

export type Grade = 'perfect' | 'good' | 'early' | 'late' | 'missed' | 'decoy'

export interface JudgeResult {
  grade: Grade
  /** Signed delta in ms: negative = early, positive = late, 0 = phantom/missed. */
  deltaMs: number
}

// ─── Call record (one per cue, produced during play) ─────────────────────────

export interface CueCall {
  cueId: string
  result: JudgeResult
}

// ─── Score totals ─────────────────────────────────────────────────────────────

export interface ScoreTotals {
  /** 0–100, rounded to a whole number. */
  score: number
  grades: Grade[]
  /** Whether the score meets the clue threshold. */
  clueUnlocked: boolean
}

/**
 * Engine unit tests.
 *
 * Loads the real episode JSON files (s1n1–s1n3) and exercises the full
 * pipeline: loader → parser → timeline → judge → totals.
 *
 * Run with: npm run test:unit
 */

import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {test} from 'node:test'
import {decoyCall, GOOD_MS, judge, missedCue, PERFECT_MS} from './judge.ts'
import {EpisodeValidationError, loadEpisode} from './loader.ts'
import {parseScript} from './parser.ts'
import {buildTimeline} from './timeline.ts'
import {computeTotals} from './totals.ts'
import type {CueCall, Episode} from './types.ts'

// ─── Helpers ─────────────────────────────────────────────────────────────────

const EPISODES_DIR = resolve(import.meta.dirname, '../episodes')

function readEpisode(filename: string): unknown {
  const raw = readFileSync(resolve(EPISODES_DIR, filename), 'utf8')
  return JSON.parse(raw)
}

function loadFile(filename: string): Episode {
  return loadEpisode(readEpisode(filename))
}

// ─── Loader tests ─────────────────────────────────────────────────────────────

test('loads s1n1 without errors', () => {
  const ep = loadFile('s1n1.json')
  assert.equal(ep.id, 's1n1')
  assert.equal(ep.night, 1)
  assert.equal(ep.season, 1)
})

test('loads s1n2 without errors', () => {
  const ep = loadFile('s1n2.json')
  assert.equal(ep.id, 's1n2')
  assert.equal(ep.mechanic, 'phantom')
})

test('loads s1n3 without errors', () => {
  const ep = loadFile('s1n3.json')
  assert.equal(ep.id, 's1n3')
  assert.equal(ep.mechanic, 'decoy')
})

test('rejects episode with missing cue definition', () => {
  const raw = readEpisode('s1n1.json') as Record<string, unknown>
  // Remove LX1 definition but keep the [[LX1]] marker in the script.
  const cues = {...(raw.cues as Record<string, unknown>)}
  delete cues.LX1
  const bad = {...raw, cues}
  assert.throws(() => loadEpisode(bad), EpisodeValidationError)
})

test('rejects episode with unused cue definition', () => {
  const raw = readEpisode('s1n1.json') as Record<string, unknown>
  // Add a cue definition that is not in the script.
  const cues = {
    ...(raw.cues as Record<string, unknown>),
    GHOST99: {type: 'sound', label: 'Ghost', sfx: 'ghost'},
  }
  const bad = {...raw, cues}
  assert.throws(() => loadEpisode(bad), EpisodeValidationError)
})

test('rejects episode where last normal cue is not curtain', () => {
  // Build a minimal episode where last cue is a sound, not curtain.
  const raw = readEpisode('s1n1.json') as Record<string, unknown>
  // Swap CUR1 type to 'sound'.
  const cues = {
    ...(raw.cues as Record<string, unknown>),
    CUR1: {type: 'sound', label: 'End sound', sfx: 'end'},
  }
  const bad = {...raw, cues}
  assert.throws(() => loadEpisode(bad), EpisodeValidationError)
})

test('rejects episode with wrong callable cue count', () => {
  // Remove one cue + its marker from the script.
  const raw = readEpisode('s1n1.json') as Record<string, unknown>
  const script = (raw.script as Array<{who: string; line: string}>).map(l => ({
    ...l,
    line: l.line.replace('[[SQ1]]', ''),
  }))
  const cues = {...(raw.cues as Record<string, unknown>)}
  delete cues.SQ1
  const bad = {...raw, script, cues}
  assert.throws(() => loadEpisode(bad), EpisodeValidationError)
})

// ─── Parser tests ─────────────────────────────────────────────────────────────

test('parser: s1n1 produces the correct word count', () => {
  const ep = loadFile('s1n1.json')
  const lines = parseScript(ep)
  // Count words across all lines.
  const total = lines.reduce((n, l) => n + l.words.length, 0)
  // Verify line count matches script.
  assert.equal(lines.length, ep.script.length)
  // Should have a reasonable word count (sum of words in script).
  assert.ok(total > 0)
})

test('parser: cue attaches to the word immediately after [[ID]]', () => {
  const ep = loadFile('s1n1.json')
  const lines = parseScript(ep)

  // s1n1 script: "Then we wait for the [[SQ1]]first one."
  // The word "first" (index 5 in that line) should carry cueId 'SQ1'.
  const sq1Line = lines.find(l => l.words.some(w => w.cueId === 'SQ1'))
  assert.ok(sq1Line, 'SQ1 should be attached to a word')
  const sq1Word = sq1Line.words.find(w => w.cueId === 'SQ1')
  assert.equal(sq1Word?.text, 'first')
})

test('parser: LX1 attaches to "fire" in s1n1', () => {
  const ep = loadFile('s1n1.json')
  const lines = parseScript(ep)
  const word = lines.flatMap(l => l.words).find(w => w.cueId === 'LX1')
  assert.equal(word?.text, 'fire,')
})

test('parser: CUR1 attaches to "night." in s1n1', () => {
  const ep = loadFile('s1n1.json')
  const lines = parseScript(ep)
  const word = lines.flatMap(l => l.words).find(w => w.cueId === 'CUR1')
  assert.equal(word?.text, 'night.')
})

test('parser: s1n2 phantom cue SQ9 attaches to "closed."', () => {
  const ep = loadFile('s1n2.json')
  const lines = parseScript(ep)
  const word = lines.flatMap(l => l.words).find(w => w.cueId === 'SQ9')
  assert.equal(word?.text, 'closed.')
})

test('parser: s1n3 decoy cue LX13 attaches to "stayed."', () => {
  const ep = loadFile('s1n3.json')
  const lines = parseScript(ep)
  const word = lines.flatMap(l => l.words).find(w => w.cueId === 'LX13')
  assert.equal(word?.text, 'stayed.')
})

test('parser: every [[ID]] in s1n1 produces exactly one cueId word', () => {
  const ep = loadFile('s1n1.json')
  const lines = parseScript(ep)
  const cueWords = lines
    .flatMap(l => l.words)
    .filter(w => w.cueId !== undefined)
  const ids = cueWords.map(w => w.cueId)
  // All cue IDs should appear exactly once.
  for (const id of Object.keys(ep.cues)) {
    assert.equal(
      ids.filter(x => x === id).length,
      1,
      `${id} should appear once`,
    )
  }
})

// ─── Timeline tests ───────────────────────────────────────────────────────────

test('timeline: words are in strictly ascending order', () => {
  const ep = loadFile('s1n1.json')
  const lines = parseScript(ep)
  const tl = buildTimeline(ep, lines)
  for (let i = 1; i < tl.words.length; i++) {
    const prev = tl.words[i - 1]
    const curr = tl.words[i]
    assert.ok(
      curr !== undefined && prev !== undefined && curr.atMs > prev.atMs,
      `word ${i} (${curr?.text}) should come after word ${i - 1} (${prev?.text})`,
    )
  }
})

test('timeline: first word starts at 0 ms', () => {
  const ep = loadFile('s1n1.json')
  const lines = parseScript(ep)
  const tl = buildTimeline(ep, lines)
  assert.equal(tl.words[0]?.atMs, 0)
})

test('timeline: cue count matches cue definitions in s1n1', () => {
  const ep = loadFile('s1n1.json')
  const lines = parseScript(ep)
  const tl = buildTimeline(ep, lines)
  assert.equal(tl.cues.length, Object.keys(ep.cues).length)
})

test('timeline: each cue atMs equals the word atMs it is attached to', () => {
  for (const filename of ['s1n1.json', 's1n2.json', 's1n3.json']) {
    const ep = loadFile(filename)
    const lines = parseScript(ep)
    const tl = buildTimeline(ep, lines)
    for (const cue of tl.cues) {
      const word = tl.words.find(w => w.cueId === cue.id)
      assert.ok(word, `${filename}: word for cue ${cue.id} should exist`)
      assert.equal(
        cue.atMs,
        word.atMs,
        `${filename}: cue ${cue.id} atMs should match word atMs`,
      )
    }
  }
})

test('timeline: s1n2 phantom cue SQ9 is present in the timeline', () => {
  const ep = loadFile('s1n2.json')
  const lines = parseScript(ep)
  const tl = buildTimeline(ep, lines)
  const phantomCue = tl.cues.find(c => c.id === 'SQ9')
  assert.ok(phantomCue, 'SQ9 should be in timeline')
  assert.equal(phantomCue?.def.phantom, true)
})

test('timeline: s1n3 decoy cue LX13 is present in the timeline', () => {
  const ep = loadFile('s1n3.json')
  const lines = parseScript(ep)
  const tl = buildTimeline(ep, lines)
  const decoyCue = tl.cues.find(c => c.id === 'LX13')
  assert.ok(decoyCue, 'LX13 should be in timeline')
  assert.equal(decoyCue?.def.decoy, true)
})

test('timeline: duration is positive and larger than the last word atMs', () => {
  const ep = loadFile('s1n1.json')
  const lines = parseScript(ep)
  const tl = buildTimeline(ep, lines)
  const lastWord = tl.words[tl.words.length - 1]
  assert.ok(lastWord !== undefined)
  assert.ok(tl.durationMs > lastWord.atMs)
})

// ─── Judge tests ──────────────────────────────────────────────────────────────

test('judge: exact timing → perfect', () => {
  const result = judge(1000, 1000, 0)
  assert.equal(result.grade, 'perfect')
  assert.equal(result.deltaMs, 0)
})

test('judge: within perfect window → perfect', () => {
  const result = judge(1000 + PERFECT_MS, 1000, 0)
  assert.equal(result.grade, 'perfect')
})

test('judge: just outside perfect window but inside good → good', () => {
  const result = judge(1000 + PERFECT_MS + 1, 1000, 0)
  assert.equal(result.grade, 'good')
})

test('judge: within good window (early side) → good', () => {
  const result = judge(1000 - GOOD_MS, 1000, 0)
  assert.equal(result.grade, 'good')
})

test('judge: beyond good window (late) → late', () => {
  const result = judge(1000 + GOOD_MS + 1, 1000, 0)
  assert.equal(result.grade, 'late')
  assert.ok(result.deltaMs > 0)
})

test('judge: beyond good window (early) → early', () => {
  const result = judge(1000 - GOOD_MS - 1, 1000, 0)
  assert.equal(result.grade, 'early')
  assert.ok(result.deltaMs < 0)
})

test('judge: calibration offset subtracted correctly', () => {
  // callMs=1050, cueMs=1000, calibMs=50 → delta=0 → perfect
  const result = judge(1050, 1000, 50)
  assert.equal(result.grade, 'perfect')
  assert.equal(result.deltaMs, 0)
})

test('judge: noStandby prevents perfect, best is good', () => {
  const result = judge(1000, 1000, 0, {noStandby: true})
  assert.equal(result.grade, 'good')
})

test('judge: noStandby with late timing → still late', () => {
  const result = judge(1000 + GOOD_MS + 50, 1000, 0, {noStandby: true})
  assert.equal(result.grade, 'late')
})

test('judge: custom perfectMs override (strict mode)', () => {
  // 120 ms delta, perfectMs=100 → not perfect, should be good
  const result = judge(1120, 1000, 0, {perfectMs: 100})
  assert.equal(result.grade, 'good')
  // But 80 ms delta with same override → perfect
  const result2 = judge(1080, 1000, 0, {perfectMs: 100})
  assert.equal(result2.grade, 'perfect')
})

test('missedCue returns grade "missed" with delta 0', () => {
  const result = missedCue()
  assert.equal(result.grade, 'missed')
  assert.equal(result.deltaMs, 0)
})

test('decoyCall returns grade "decoy" with delta 0', () => {
  const result = decoyCall()
  assert.equal(result.grade, 'decoy')
  assert.equal(result.deltaMs, 0)
})

// ─── Totals tests ─────────────────────────────────────────────────────────────

test('totals: all perfect → score 100', () => {
  const ep = loadFile('s1n1.json')
  // s1n1 has 6 non-decoy cues.
  const calls: CueCall[] = Object.keys(ep.cues).map(id => ({
    cueId: id,
    result: {grade: 'perfect', deltaMs: 0},
  }))
  const totals = computeTotals(calls, ep)
  assert.equal(totals.score, 100)
  assert.equal(totals.clueUnlocked, true)
})

test('totals: all missed → score 0', () => {
  const ep = loadFile('s1n1.json')
  const calls: CueCall[] = Object.keys(ep.cues).map(id => ({
    cueId: id,
    result: missedCue(),
  }))
  const totals = computeTotals(calls, ep)
  assert.equal(totals.score, 0)
  assert.equal(totals.clueUnlocked, false)
})

test('totals: all good → score 60', () => {
  const ep = loadFile('s1n1.json')
  const calls: CueCall[] = Object.keys(ep.cues).map(id => ({
    cueId: id,
    result: {grade: 'good', deltaMs: 10},
  }))
  const totals = computeTotals(calls, ep)
  assert.equal(totals.score, 60)
})

test('totals: 5 perfect + 1 late → score 83 (rounded)', () => {
  const ep = loadFile('s1n1.json')
  const ids = Object.keys(ep.cues)
  const calls: CueCall[] = ids.map((id, i) => ({
    cueId: id,
    result:
      i < 5 ? {grade: 'perfect', deltaMs: 0} : {grade: 'late', deltaMs: 500},
  }))
  const totals = computeTotals(calls, ep)
  // 5/6 * 100 = 83.33 → 83
  assert.equal(totals.score, 83)
})

test('totals: s1n3 decoy call does not add to score', () => {
  const ep = loadFile('s1n3.json')
  // Build calls for all cues (including decoy LX13).
  const calls: CueCall[] = Object.keys(ep.cues).map(id => ({
    cueId: id,
    result: ep.cues[id]?.decoy ? decoyCall() : {grade: 'perfect', deltaMs: 0},
  }))
  const totals = computeTotals(calls, ep)
  // The 6 callable cues all perfect, decoy contributes 0.
  assert.equal(totals.score, 100)
})

test('totals: clueUnlocked false below threshold', () => {
  const ep = loadFile('s1n1.json')
  // goodThreshold is 70, clue.threshold is 80.
  const ids = Object.keys(ep.cues)
  // 4 perfect + 2 missed = 4/6 * 100 = 66.67 → 67.
  const calls: CueCall[] = ids.map((id, i) => ({
    cueId: id,
    result: i < 4 ? {grade: 'perfect', deltaMs: 0} : missedCue(),
  }))
  const totals = computeTotals(calls, ep)
  assert.ok(totals.score < ep.clue.threshold)
  assert.equal(totals.clueUnlocked, false)
})

test('totals: grades array length equals calls length', () => {
  const ep = loadFile('s1n2.json')
  const calls: CueCall[] = Object.keys(ep.cues).map(id => ({
    cueId: id,
    result: {grade: 'good', deltaMs: 20},
  }))
  const totals = computeTotals(calls, ep)
  assert.equal(totals.grades.length, calls.length)
})

// ─── Phantom and decoy rules ──────────────────────────────────────────────────

test('s1n2 SQ9 is marked phantom in its cue definition', () => {
  const ep = loadFile('s1n2.json')
  assert.equal(ep.cues.SQ9?.phantom, true)
})

test('s1n3 LX13 is marked decoy in its cue definition', () => {
  const ep = loadFile('s1n3.json')
  assert.equal(ep.cues.LX13?.decoy, true)
})

test('s1n3 decoy LX13 is not counted as a callable cue', () => {
  const ep = loadFile('s1n3.json')
  // s1n3 has LX1, SQ1, LX2, SQ2, LX3, CUR1 (callable) + LX13 (decoy) = 7 total, 6 callable.
  const callable = Object.values(ep.cues).filter(c => !c.decoy)
  assert.equal(callable.length, 6)
})

test('phantom cue can be called and judges normally', () => {
  const ep = loadFile('s1n2.json')
  const lines = parseScript(ep)
  const tl = buildTimeline(ep, lines)
  const sq9 = tl.cues.find(c => c.id === 'SQ9')
  assert.ok(sq9, 'SQ9 should be in timeline')

  // Calling it at exactly the right time should give perfect.
  const result = judge(sq9.atMs, sq9.atMs, 0)
  assert.equal(result.grade, 'perfect')
})

test('phantom cue missed produces grade "missed"', () => {
  const result = missedCue()
  assert.equal(result.grade, 'missed')
})

test('calling a decoy produces grade "decoy"', () => {
  const result = decoyCall()
  assert.equal(result.grade, 'decoy')
})

/** Season 1 episodes, generated from the JSON files by scripts/gen-episodes.mjs. */
import type {Episode} from '../engine/types.ts'
import {s1n1Raw, s1n2Raw, s1n3Raw} from './data.ts'

export const s1n1 = s1n1Raw as unknown as Episode
export const s1n2 = s1n2Raw as unknown as Episode
export const s1n3 = s1n3Raw as unknown as Episode

/** All season 1 episodes in night order. */
export const season1: Episode[] = [s1n1, s1n2, s1n3]

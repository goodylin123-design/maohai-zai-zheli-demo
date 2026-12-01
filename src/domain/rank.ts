// 排序：五個因子加權（docs/04 第 3 節）
import { toMinutes } from './calendar'
import type { Owner, Pet, Resident, Session } from './types'

export const WEIGHTS = { distance: 0.25, timeOverlap: 0.25, intensity: 0.2, semantic: 0.2, feedback: 0.1 }

const INTENSITY: Record<string, Record<string, number>> = {
  slow: { low: 1.0, medium: 0.7, high: 0.2 },
  normal: { low: 0.8, medium: 1.0, high: 0.7 },
  brisk: { low: 0.5, medium: 0.9, high: 1.0 },
}

export type ScoreParts = { distance: number; timeOverlap: number; intensity: number; semantic: number; feedback: number }
export type Ranked = { resident: Resident; parts: ScoreParts; total: number; walkMinutes: number }

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v))

export function walkMinutes(a: Owner, b: Resident): number {
  return Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y) / 80
}

export function timeOverlap(pet: Pet, resident: Resident): number {
  const total = pet.walkHabit.reduce((s, w) => s + toMinutes(w.end) - toMinutes(w.start), 0)
  if (!total) return 0
  let overlap = 0
  for (const w of pet.walkHabit) {
    for (const a of resident.availability) {
      if (a.weekday !== w.weekday) continue
      const lo = Math.max(toMinutes(w.start), toMinutes(a.start))
      const hi = Math.min(toMinutes(w.end), toMinutes(a.end))
      if (hi > lo) overlap += hi - lo
    }
  }
  return clamp(overlap / total)
}

/** 沒有嵌入模型時的替代：以關鍵詞重疊率估計語意相近程度 */
const KEYWORDS = ['散步', '慢', '公園', '早上', '下午', '養過狗', '狗', '摸', '溫和', '老', '跑', '運動', '固定時間', '親人']
export function keywordSimilarity(a: string, b: string): number {
  const ka = KEYWORDS.filter((k) => a.includes(k))
  const kb = KEYWORDS.filter((k) => b.includes(k))
  if (!ka.length || !kb.length) return 0.4
  const inter = ka.filter((k) => kb.includes(k)).length
  return clamp(0.4 + (inter / Math.min(ka.length, kb.length)) * 0.6)
}

export function feedbackScore(pet: Pet, resident: Resident, sessions: Session[]): number {
  const list = sessions.filter((s) => s.petId === pet.id && s.residentId === resident.id)
  if (!list.length) return 0.5
  const map = { 1: 1.0, 2: 0.6, 3: 0.2 } as const
  return list.reduce((s, x) => s + map[x.petState], 0) / list.length
}

export function score(pet: Pet, owner: Owner, resident: Resident, sessions: Session[], semantic?: number): Ranked {
  const mins = walkMinutes(owner, resident)
  const parts: ScoreParts = {
    distance: clamp(1 - mins / 15),
    timeOverlap: timeOverlap(pet, resident),
    intensity: INTENSITY[resident.mobility][pet.energy],
    semantic: semantic ?? keywordSimilarity(resident.experienceText + resident.preferenceText, pet.temperamentText),
    feedback: feedbackScore(pet, resident, sessions),
  }
  const total =
    parts.distance * WEIGHTS.distance +
    parts.timeOverlap * WEIGHTS.timeOverlap +
    parts.intensity * WEIGHTS.intensity +
    parts.semantic * WEIGHTS.semantic +
    parts.feedback * WEIGHTS.feedback
  return { resident, parts, total, walkMinutes: mins }
}

/** 只取總分 ≥ 0.5 的候選，最多 3 位 */
export function rank(pet: Pet, owner: Owner, candidates: Resident[], sessions: Session[]): Ranked[] {
  return candidates
    .map((r) => score(pet, owner, r, sessions))
    .sort((a, b) => b.total - a.total)
    .filter((r) => r.total >= 0.5)
    .slice(0, 3)
}

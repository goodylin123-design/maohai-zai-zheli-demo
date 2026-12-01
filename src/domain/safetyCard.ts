// 毛孩安心卡規則（Demo 腳本 4.5 節）
import type { Owner, Pet } from './types'

export const HOSPITAL_WORDS = ['住院', '開刀', '入住機構', '手術']

/** 何時主動提議建立安心卡 */
export function shouldProposeSafetyCard(owner: Owner, pet: Pet, text = ''): { propose: boolean; reason: string } {
  if (owner.age >= 70 && owner.livesAlone) return { propose: true, reason: `飼主 ${owner.age} 歲、獨居` }
  if (owner.age >= 65 && pet.ageYears >= 7) return { propose: true, reason: `飼主 ${owner.age} 歲、${pet.name} ${pet.ageYears} 歲` }
  const w = HOSPITAL_WORDS.find((k) => text.includes(k))
  if (w) return { propose: true, reason: `對話提到「${w}」` }
  return { propose: false, reason: '' }
}

export type Backup = { residentId: string; name: string; role: string; agreed: boolean }

export type SafetyCard = {
  ownerId: string
  petId: string
  dailyCare: string
  medication: string
  vet: string
  chief: string
  family: string
  key: string
  backups: Backup[]
  active: boolean
  activatedDay?: number
  days?: number
}

export const MAX_BACKUPS = 2

/** 依後援分工排出住院期間的照顧班表 */
export function buildRoster(card: SafetyCard, startDay: number, days: number) {
  const rows: { day: number; feed: string; walk: string }[] = []
  const feeder = card.backups.find((b) => b.role.includes('餵'))?.name ?? '—'
  const walker = card.backups.find((b) => b.role.includes('散步'))?.name ?? '—'
  for (let i = 0; i < days; i++) rows.push({ day: startDay + i, feed: feeder, walk: walker })
  return rows
}

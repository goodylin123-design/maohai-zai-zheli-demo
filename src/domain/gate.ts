// 安全閘門：任一項未通過就不推薦（docs/04 第 2 節）
import { weekRange } from './calendar'
import type { CompanionRequest, GateResult, Owner, Pet, Resident, Session } from './types'

export type GateContext = {
  today: number
  owner: Owner
  sessions: Session[]
  firstMeetingScheduled?: boolean
}

export function gate(pet: Pet, resident: Resident, request: CompanionRequest, ctx: GateContext): GateResult[] {
  const { today, owner, sessions } = ctx
  const r: GateResult[] = []

  const g1 = resident.consent.signed && resident.consent.identityVerified && owner.consent.signed && owner.consent.identityVerified
  r.push({ code: 'G1', label: '雙方同意與身分確認', passed: g1, detail: g1 ? '雙方已簽同意書，里長完成身分確認' : '尚未完成同意或身分確認' })

  const g2 = resident.age >= 18 || (!!resident.guardianId && !!request.guardianPresent)
  r.push({ code: 'G2', label: '未成年者有監護人', passed: g2, detail: resident.age >= 18 ? `${resident.age} 歲，成年` : g2 ? '監護人同行' : '未滿 18 歲且無監護人同行' })

  const a = pet.assessment
  const g3 = a.status === 'passed' && (a.validUntilDay ?? 0) >= today
  r.push({ code: 'G3', label: '毛孩適性評估有效', passed: g3, detail: g3 ? `有效至第 ${a.validUntilDay} 天` : a.status === 'pending' ? '尚未完成評估' : '評估未通過或已過期' })

  const conflict = resident.allergies.includes(pet.species) || resident.fears.includes(pet.species)
  r.push({ code: 'G4', label: '無過敏或懼怕衝突', passed: !conflict, detail: conflict ? '居民對此物種過敏或懼怕' : '無' })

  const [mon, sun] = weekRange(today)
  const weekSessions = sessions
    .filter((s) => s.petId === pet.id && s.day >= mon && s.day <= sun && s.day < today && s.ownerConfirmed && s.residentConfirmed)
    .sort((x, y) => x.day - y.day)
  const g5 = weekSessions.length < pet.weeklyCap
  r.push({ code: 'G5', label: '本週陪伴未達上限', passed: g5, detail: `本週 ${weekSessions.length}／${pet.weeklyCap} 次` })

  const last = weekSessions[weekSessions.length - 1]
  const g6 = !last || last.petState !== 3
  r.push({ code: 'G6', label: '最近狀態正常', passed: g6, detail: g6 ? (last ? `最近一次狀態 ${stateLabel(last.petState)}` : '本週尚無紀錄') : `第 ${last.day} 天飼主回報「累」，暫停到下週一（第 ${sun + 1} 天）` })

  const g7 = !pet.pausedUntilDay || pet.pausedUntilDay < today
  r.push({ code: 'G7', label: '毛孩未暫停', passed: g7, detail: g7 ? '未暫停' : `暫停至第 ${pet.pausedUntilDay} 天` })

  const codes = pet.constraints.map((c) => c.code)
  let g8 = true
  const notes: string[] = []
  if (codes.includes('avoid_other_dogs')) {
    if (request.groupWalk) g8 = false
    notes.push('避開其他犬')
  }
  if (codes.includes('avoid_young_children')) {
    if (resident.age < 12 || request.withChildren) g8 = false
    notes.push('避開幼童')
  }
  if (codes.includes('slow_pace_only')) notes.push('慢步調（影響排序）')
  r.push({ code: 'G8', label: '互動限制相容', passed: g8, detail: notes.length ? notes.join('、') : '無特殊限制' })

  r.push({ code: 'G9', label: '居民無未結案事件', passed: !resident.openIncident, detail: resident.openIncident ? '有未結案事件' : '無' })

  r.push({ code: 'G10', label: '首次見面飼主在場', passed: true, detail: ctx.firstMeetingScheduled ? '已排入' : '媒合後排入，未排入不能開始陪伴' })

  return r
}

export function gatePassed(results: GateResult[]): boolean {
  return results.every((g) => g.passed)
}

export function stateLabel(s: 1 | 2 | 3): string {
  return s === 1 ? '很放鬆' : s === 2 ? '普通' : '累或緊張'
}

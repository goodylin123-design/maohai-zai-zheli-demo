// 照護支持分級（docs/04 第 4 節）：等級由程式決定，訊號可由 AI 或關鍵詞擷取
import type { Checkin, Level, Signal } from './types'

const RED_SIGNALS = ['relinquish_intent', 'animal_injury', 'animal_abuse', 'animal_lost']
const NEG_SIGNALS = ['strain_rise', 'care_interruption', 'neighbor_conflict', 'financial_pressure', 'behavior_issue', 'willingness_drop']

export const SIGNAL_LABEL: Record<string, string> = {
  strain_rise: '吃力度上升',
  care_interruption: '照顧中斷',
  neighbor_conflict: '鄰里衝突',
  financial_pressure: '經濟壓力',
  behavior_issue: '行為問題',
  willingness_drop: '意願下降',
  relinquish_intent: '提到送養或丟棄',
  animal_injury: '毛孩受傷',
  animal_abuse: '疑似不當對待',
  animal_lost: '毛孩走失',
  health_symptom: '健康症狀',
}

export const LEVEL_LABEL: Record<Level, string> = { green: '綠｜穩定', yellow: '黃｜留意', orange: '橘｜需要支持', red: '紅｜立即聯繫' }

export const ACTION_LABEL: Record<string, string> = {
  recommend_neighbor_walk: '推薦同里鄰居幫忙散步',
  refer_trainer: '轉介合作訓練師',
  chief_mediation: '請里長協助與鄰居溝通',
  send_newborn_checklist: '傳送「迎接新生兒」準備清單',
  increase_checkin_frequency: '關懷改為每週一次',
  temporary_boarding_info: '提供短期安置資訊',
  legal_rehoming_info: '提供合法送養管道',
  urge_vet_visit: '建議就醫，毛孩暫停媒合',
  propose_safety_card: '提議建立毛孩安心卡',
}

export type Classification = {
  level: Level
  reason: string
  signals: Signal[]
  actions: string[]
  followUpDueDay?: number
  immediate?: boolean
  nextCheckinInDays: number
}

export function classify(checkin: Checkin, history: Checkin[], keywordRed = false): Classification {
  const prev = history.filter((h) => h.ownerId === checkin.ownerId && h.day < checkin.day).sort((a, b) => b.day - a.day)
  const signals: Signal[] = [...checkin.signals]
  if (prev[0] && checkin.strainScore - prev[0].strainScore >= 2) {
    signals.unshift({ type: 'strain_rise', quote: `${prev[0].strainScore} 分 → ${checkin.strainScore} 分` })
  }
  const types = new Set(signals.map((s) => s.type))
  const negKinds = NEG_SIGNALS.filter((t) => types.has(t)).length
  const upcoming = checkin.lifeEvents.some((e) => e.status === 'upcoming')

  // 56 天內「已發生」的生活變化，最近兩次（含本次）吃力度都 ≤ 2 才算恢復
  const recentEvents = [checkin, ...prev].filter((c) => checkin.day - c.day <= 56 && c.lifeEvents.some((e) => e.status === 'occurred'))
  const recovered = checkin.strainScore <= 2 && (prev[0]?.strainScore ?? 99) <= 2
  const occurredUnrecovered = recentEvents.length > 0 && !recovered

  let level: Level
  let reason: string
  if (RED_SIGNALS.some((t) => types.has(t)) || keywordRed) {
    level = 'red'
    reason = '出現送養、受傷、走失或不當對待的訊號'
  } else if (checkin.strainScore >= 4 || negKinds >= 2) {
    level = 'orange'
    reason = `吃力度 ${checkin.strainScore}${negKinds ? `，負向訊號 ${negKinds} 種` : ''}`
  } else if (checkin.strainScore === 3) {
    level = 'yellow'
    reason = '吃力度 3'
  } else if (occurredUnrecovered) {
    level = 'yellow'
    reason = '生活變化已發生，尚未連續兩次 ≤ 2 分'
  } else {
    level = 'green'
    reason = upcoming ? '生活變化為預告，維持綠級' : recentEvents.length ? '連續兩次 ≤ 2 分，已恢復' : '穩定'
  }

  const actions: string[] = []
  if ((level === 'orange' || level === 'red') && types.has('care_interruption')) actions.push('recommend_neighbor_walk')
  if (types.has('behavior_issue') || types.has('neighbor_conflict')) actions.push('refer_trainer')
  if (types.has('neighbor_conflict')) actions.push('chief_mediation')
  if (checkin.lifeEvents.some((e) => e.type === 'newborn' && e.status === 'upcoming')) actions.push('send_newborn_checklist', 'increase_checkin_frequency')
  if (level === 'red' && types.has('relinquish_intent')) actions.push('temporary_boarding_info', 'legal_rehoming_info')
  if (types.has('health_symptom')) actions.push('urge_vet_visit')

  const followUpDueDay = level === 'orange' ? checkin.day + 2 : level === 'red' ? checkin.day + 1 : undefined
  const immediate = types.has('animal_injury') || types.has('animal_lost')
  const nextCheckinInDays = level === 'green' && !upcoming ? 14 : 7

  return { level, reason, signals, actions, followUpDueDay, immediate, nextCheckinInDays }
}

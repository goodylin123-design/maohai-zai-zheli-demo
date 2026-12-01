// 陪伴紀錄異常（docs/04 第 5 節）：有異常時點數暫停，時數照記
import { toMinutes, weekRange } from './calendar'
import type { Pet, Session } from './types'

export const ANOMALY_LABEL: Record<string, string> = {
  overlap: '同一天時間重疊',
  over_weekly_cap: '超過每週次數上限',
  over_session_max: '單次超過時間上限',
  unconfirmed_24h: '隔天仍有一方未確認',
  high_frequency: '居民一週合計超過 300 分鐘',
}

export function detectAnomalies(session: Session, all: Session[], pet: Pet, today: number): string[] {
  const flags: string[] = []
  const s0 = toMinutes(session.start)
  const e0 = toMinutes(session.end)
  const overlap = all.some(
    (o) =>
      o.id !== session.id &&
      o.day === session.day &&
      (o.residentId === session.residentId || o.petId === session.petId) &&
      toMinutes(o.start) < e0 &&
      s0 < toMinutes(o.end),
  )
  if (overlap) flags.push('overlap')

  const [mon, sun] = weekRange(session.day)
  const weekCount = all.filter((o) => o.petId === session.petId && o.day >= mon && o.day <= sun && o.ownerConfirmed && o.residentConfirmed).length
  if (weekCount > pet.weeklyCap) flags.push('over_weekly_cap')
  if (session.minutes > pet.sessionMaxMinutes) flags.push('over_session_max')
  if (today > session.day + 1 && !(session.ownerConfirmed && session.residentConfirmed)) flags.push('unconfirmed_24h')
  const weekMinutes = all.filter((o) => o.residentId === session.residentId && o.day >= mon && o.day <= sun).reduce((a, o) => a + o.minutes, 0)
  if (weekMinutes > 300) flags.push('high_frequency')
  return flags
}

// 點數（docs/04 第 6 節）：時數全記；每隻毛孩、每位居民、每期最多 240 分鐘可獎勵
import { periodOfDay } from './calendar'
import type { Session } from './types'

export const PERIOD_CAP = 240
export const POINTS_PER_HOUR = 100

export type PointsPeriod = { period: number; recorded: number; carriedIn: number; rewardable: number; points: number; carryOut: number }

export function computePoints(sessions: Session[], periods = 3): PointsPeriod[] {
  const ok = sessions.filter((s) => s.ownerConfirmed && s.residentConfirmed && s.pointsStatus !== 'held')
  const out: PointsPeriod[] = []
  let carry = 0
  for (let p = 1; p <= periods; p++) {
    const recorded = ok.filter((s) => periodOfDay(s.day) === p).reduce((a, s) => a + s.minutes, 0)
    const rewardable = Math.min(PERIOD_CAP, recorded + carry)
    const hours = Math.floor(rewardable / 60)
    const leftover = rewardable - hours * 60
    out.push({ period: p, recorded, carriedIn: carry, rewardable, points: hours * POINTS_PER_HOUR, carryOut: leftover })
    carry = leftover
  }
  return out
}

export function totals(sessions: Session[]) {
  const ok = sessions.filter((s) => s.ownerConfirmed && s.residentConfirmed)
  const minutes = ok.reduce((a, s) => a + s.minutes, 0)
  return { count: ok.length, minutes, hm: `${Math.floor(minutes / 60)} 小時 ${minutes % 60} 分` }
}

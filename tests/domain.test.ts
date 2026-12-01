import { describe, expect, it } from 'vitest'
import checkinsJson from '../src/data/checkins.json'
import ownersJson from '../src/data/owners.json'
import petsJson from '../src/data/pets.json'
import residentsJson from '../src/data/residents.json'
import sessionsJson from '../src/data/sessions.json'
import { OWNER_XU, PET_AFU } from '../src/data/extra'
import { detectAnomalies } from '../src/domain/anomalies'
import { dateOfDay, weekdayOfDay, weekRange } from '../src/domain/calendar'
import { gate, gatePassed } from '../src/domain/gate'
import { classify } from '../src/domain/levels'
import { computePoints, totals } from '../src/domain/points'
import { rank } from '../src/domain/rank'
import { shouldProposeSafetyCard } from '../src/domain/safetyCard'
import type { Checkin, Owner, Pet, Resident, Session } from '../src/domain/types'

const checkins = checkinsJson as Checkin[]
const owners = ownersJson as Owner[]
const pets = petsJson as Pet[]
const residents = residentsJson as Resident[]
const sessions = sessionsJson as Session[]
const maomao = { ...pets[0], assessment: { status: 'passed', validUntilDay: 186, notes: '' } } as Pet
const chen = owners[0]
const wang = residents.find((r) => r.id === 'R-001')!
const lin = residents.find((r) => r.id === 'R-002')!

describe('日曆', () => {
  it('第 1 天是 2027-03-02 週二；第 25 天週五；第 40 天週六', () => {
    expect(dateOfDay(1).toISOString().slice(0, 10)).toBe('2027-03-02')
    expect(weekdayOfDay(1)).toBe(2)
    expect(weekdayOfDay(25)).toBe(5)
    expect(weekdayOfDay(40)).toBe(6)
    expect(weekRange(40)).toEqual([35, 41])
  })
})

describe('照護支持分級：毛毛飼主', () => {
  const expected: [number, string][] = [
    [7, 'green'],
    [21, 'orange'],
    [25, 'yellow'],
    [32, 'yellow'],
    [39, 'green'],
    [88, 'green'],
  ]
  for (const [day, level] of expected) {
    it(`第 ${day} 天 → ${level}`, () => {
      const c = checkins.find((x) => x.day === day)!
      expect(classify(c, checkins).level).toBe(level)
    })
  }
  it('第 21 天：4 種負向訊號、48 小時內聯繫、三項行動', () => {
    const r = classify(checkins.find((x) => x.day === 21)!, checkins)
    expect(r.signals.map((s) => s.type)).toEqual(['strain_rise', 'care_interruption', 'neighbor_conflict', 'willingness_drop'])
    expect(r.followUpDueDay).toBe(23)
    expect(r.actions).toEqual(['recommend_neighbor_walk', 'refer_trainer', 'chief_mediation'])
  })
})

describe('安全閘門', () => {
  it('第 22 天王伯伯與毛毛：全部通過，排序第一', () => {
    const g = gate(maomao, wang, {}, { today: 22, owner: chen, sessions: [] })
    expect(gatePassed(g)).toBe(true)
    const ranked = rank(maomao, chen, residents.filter((r) => gatePassed(gate(maomao, r, {}, { today: 22, owner: chen, sessions: [] }))), [])
    expect(ranked[0].resident.id).toBe('R-001')
    expect(Math.round(ranked[0].walkMinutes)).toBe(4)
  })
  it('第 40 天林阿嬤申請毛毛：G5、G6 未通過', () => {
    const g = gate(maomao, lin, {}, { today: 40, owner: chen, sessions })
    const failed = g.filter((x) => !x.passed).map((x) => x.code)
    expect(failed).toEqual(['G5', 'G6'])
  })
  it('吳小姐對狗過敏：G4 未通過；小安未成年且未同意：G1、G2 未通過', () => {
    const wu = residents.find((r) => r.id === 'R-005')!
    expect(gate(maomao, wu, {}, { today: 22, owner: chen, sessions: [] }).find((x) => x.code === 'G4')!.passed).toBe(false)
    const an = residents.find((r) => r.id === 'R-006')!
    const f = gate(maomao, an, {}, { today: 22, owner: chen, sessions: [] }).filter((x) => !x.passed).map((x) => x.code)
    expect(f).toContain('G1')
    expect(f).toContain('G2')
  })
})

describe('點數', () => {
  it('王伯伯與毛毛：22 次、550 分鐘、800 點', () => {
    const s = sessions.filter((x) => x.residentId === 'R-001')
    const p = computePoints(s)
    expect(p.map((x) => x.points)).toEqual([0, 400, 400])
    expect(p[0].carryOut).toBe(50)
    expect(p.reduce((a, x) => a + x.points, 0)).toBe(800)
    expect(totals(s)).toMatchObject({ count: 22, minutes: 550, hm: '9 小時 10 分' })
  })
})

describe('陪伴紀錄異常', () => {
  it('第 40 天鄭先生與豆豆兩筆重疊', () => {
    const doudou = pets.find((p) => p.id === 'D-032')!
    const s = sessions.find((x) => x.id === 'S-902')!
    expect(detectAnomalies(s, sessions, doudou, 41)).toContain('overlap')
  })
})

describe('毛孩安心卡', () => {
  it('許奶奶 81 歲獨居：提議建立', () => {
    expect(shouldProposeSafetyCard(OWNER_XU, PET_AFU).propose).toBe(true)
  })
  it('陳先生 35 歲、毛毛 4 歲：不提議', () => {
    expect(shouldProposeSafetyCard(chen, maomao).propose).toBe(false)
  })
})

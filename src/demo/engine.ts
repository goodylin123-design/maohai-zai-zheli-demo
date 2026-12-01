// 情境引擎：跳到第 N 天時，從種子資料重建狀態，再套用 N 天以前的事件。
// 每一步的後台變化由 applyStepEffect 決定，判斷一律呼叫 src/domain 的規則。
import checkinsJson from '../data/checkins.json'
import ownersJson from '../data/owners.json'
import petsJson from '../data/pets.json'
import residentsJson from '../data/residents.json'
import sessionsJson from '../data/sessions.json'
import { OWNER_XU, PET_AFU } from '../data/extra'
import { detectAnomalies } from '../domain/anomalies'
import { gate, gatePassed } from '../domain/gate'
import { classify, type Classification } from '../domain/levels'
import { rank, score, type Ranked } from '../domain/rank'
import { buildRoster, shouldProposeSafetyCard, type SafetyCard } from '../domain/safetyCard'
import type { Checkin, GateResult, Owner, Pet, Resident, Session } from '../domain/types'

export type Tab = 'overview' | 'cards' | 'care' | 'match' | 'sessions' | 'safety'

export type Todo = { id: string; text: string; due?: number; done?: boolean; tone?: 'orange' | 'red' | 'info' }

export type MatchView = {
  kind: 'search' | 'request'
  pet: Pet
  owner: Owner
  requester?: Resident
  gateRows: { resident: Resident; results: GateResult[] }[]
  ranked: Ranked[]
  alt?: { pet: Pet; owner: Owner; results: GateResult[]; ranked: Ranked }
}

export type AnomalyView = { sessions: Session[]; flags: Record<string, string[]>; resolved: boolean }

export type World = {
  day: number
  owners: Owner[]
  residents: Resident[]
  pets: Pet[]
  checkins: Checkin[]
  sessions: Session[]
  matchStatus: string
  onboard: string[]
  residentCard: string[]
  care?: { checkin: Checkin; result: Classification }
  match?: MatchView
  anomaly?: AnomalyView
  card?: SafetyCard & { stage: 'proposed' | 'inviting' | 'done'; reason: string }
  roster?: { day: number; feed: string; walk: string }[]
  photos: number[]
  chiefNotified: boolean
  todos: Todo[]
  donated: boolean
}

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x))

export const ALL_ONBOARD = ['name', 'species', 'age', 'weight', 'temperament', 'noise', 'walk', 'constraints', 'docs', 'need', 'life', 'status']
export const ALL_RESIDENT = ['name', 'age', 'alone', 'exp', 'mobility', 'allergy', 'time', 'verified']

export function buildWorld(day: number): World {
  const owners: Owner[] = [...clone(ownersJson as Owner[]), clone(OWNER_XU)]
  const residents: Resident[] = clone(residentsJson as Resident[])
  const pets: Pet[] = [...clone(petsJson as Pet[]), clone(PET_AFU)]
  const maomao = pets.find((p) => p.id === 'D-001')!
  if (day > 6) {
    maomao.assessment = { status: 'passed', validUntilDay: 186, notes: '可參與陪伴，需避開同時段其他犬隻' }
    maomao.healthDocs = { vaccine: 'verified', chip: 'verified' }
  }
  const checkins = (checkinsJson as Checkin[]).filter((c) => c.day < day)
  const sessions = (sessionsJson as Session[]).filter((s) => s.day < day).map((s) => ({ ...s }))

  const w: World = {
    day,
    owners,
    residents,
    pets,
    checkins,
    sessions,
    matchStatus: day > 25 ? '固定陪伴中：王伯伯，每週 2–3 次，早上 7 點' : day > 22 ? '已媒合：王伯伯，首次見面第 25 天（週五）' : day > 6 ? '評估通過，尚未媒合' : '待適性評估，暫不媒合',
    onboard: day > 1 ? [...ALL_ONBOARD] : [],
    residentCard: day > 22 ? [...ALL_RESIDENT] : [],
    photos: day > 75 ? [76, 77, 78, 79, 80].filter((d) => d < day) : [],
    chiefNotified: day > 75,
    todos: [],
    donated: false,
  }

  const last = [...checkins].sort((a, b) => b.day - a.day)[0]
  if (last) w.care = { checkin: last, result: classify(last, checkins) }

  if (day > 21 && day <= 23) w.todos.push({ id: 't21', text: '電話聯繫陳先生（毛毛飼主，橘級）', due: 23, tone: 'orange' })
  if (day > 23) w.todos.push({ id: 't21', text: '電話聯繫陳先生（毛毛飼主，橘級）', due: 23, done: true, tone: 'orange' })

  if (day > 60) {
    const card = makeCard(true)
    w.card = { ...card, stage: 'done', reason: '飼主 81 歲、獨居' }
    if (day > 75) {
      w.card.active = false
      w.card.activatedDay = 75
      w.roster = buildRoster(card, 76, 5)
    }
  }
  return w
}

function makeCard(agreed: boolean): SafetyCard {
  return {
    ownerId: 'O-003',
    petId: 'D-003',
    dailyCare: '每天兩餐，飼料放在廚房櫃子；每天下午散步約 15 分鐘',
    medication: '依獸醫師處方；只記錄藥袋放置位置（冰箱旁），不記錄藥名與劑量',
    vet: '○○動物醫院（虛構）',
    chief: '張里長（虛構）',
    family: '女兒，住高雄',
    key: '是否交付由許奶奶自行決定，系統不保管',
    backups: [
      { residentId: 'R-002', name: '林阿嬤', role: '陪散步', agreed },
      { residentId: 'O-002', name: '李小姐', role: '餵食、必要時帶就醫', agreed },
    ],
    active: false,
  }
}

const byId = <T extends { id: string }>(list: T[], id: string) => list.find((x) => x.id === id)!

export function searchMatch(w: World, petId: string): MatchView {
  const pet = byId(w.pets, petId)
  const owner = byId(w.owners, pet.ownerId)
  const gateRows = w.residents.map((r) => ({ resident: r, results: gate(pet, r, {}, { today: w.day, owner, sessions: w.sessions }) }))
  const passed = gateRows.filter((g) => gatePassed(g.results)).map((g) => g.resident)
  return { kind: 'search', pet, owner, gateRows, ranked: rank(pet, owner, passed, w.sessions) }
}

export function requestMatch(w: World, petId: string, residentId: string, altPetId?: string): MatchView {
  const pet = byId(w.pets, petId)
  const owner = byId(w.owners, pet.ownerId)
  const requester = byId(w.residents, residentId)
  const results = gate(pet, requester, {}, { today: w.day, owner, sessions: w.sessions })
  const view: MatchView = { kind: 'request', pet, owner, requester, gateRows: [{ resident: requester, results }], ranked: [] }
  if (altPetId) {
    const ap = byId(w.pets, altPetId)
    const ao = byId(w.owners, ap.ownerId)
    view.alt = { pet: ap, owner: ao, results: gate(ap, requester, {}, { today: w.day, owner: ao, sessions: w.sessions }), ranked: score(ap, ao, requester, w.sessions) }
  }
  return view
}

export type Effect = { world: World; tab?: Tab; toast?: string }

export function applyStepEffect(stepId: string, w0: World): Effect {
  const w: World = { ...w0, todos: [...w0.todos] }
  const add = (keys: string[]) => Array.from(new Set([...w.onboard, ...keys]))
  const addR = (keys: string[]) => Array.from(new Set([...w.residentCard, ...keys]))
  const checkin = (id: string) => {
    const c = (checkinsJson as Checkin[]).find((x) => x.id === id)!
    w.checkins = [...w.checkins.filter((x) => x.id !== id), c]
    w.care = { checkin: c, result: classify(c, w.checkins) }
  }
  switch (stepId) {
    case 'd1-0':
      w.onboard = []
      return { world: w, tab: 'cards' }
    case 'd1-1':
      w.onboard = add(['name', 'species', 'age', 'weight', 'temperament', 'noise'])
      return { world: w, tab: 'cards' }
    case 'd1-2':
      w.onboard = add(['walk', 'constraints'])
      return { world: w, tab: 'cards' }
    case 'd1-3':
      w.onboard = add(['docs', 'need', 'life', 'status'])
      return { world: w, tab: 'cards', toast: '資料卡完成；評估前不會推薦給任何人' }
    case 'd7-1':
      checkin('C-007')
      return { world: w, tab: 'care' }
    case 'd7-2':
      return { world: w, tab: 'care', toast: '已傳送準備清單，附官方提示' }
    case 'd21-1':
      checkin('C-021')
      w.todos.push({ id: 't21', text: '電話聯繫陳先生（毛毛飼主，橘級）', due: 23, tone: 'orange' })
      return { world: w, tab: 'care', toast: '橘級：48 小時內由專人聯繫' }
    case 'd21-2':
      w.todos = w.todos.map((t) => (t.id === 't21' ? { ...t, text: '電話聯繫陳先生：安排鄰居散步、訓練師諮詢、里長協助溝通' } : t))
      return { world: w, tab: 'overview', toast: '管理員待辦已新增' }
    case 'd22-1':
      w.residentCard = addR(['name', 'age', 'alone', 'exp', 'mobility'])
      return { world: w, tab: 'cards' }
    case 'd22-2':
      w.residentCard = addR(['allergy', 'time', 'verified'])
      return { world: w, tab: 'cards', toast: '王伯伯資料完整，里長完成身分確認' }
    case 'd22-3':
      w.match = searchMatch(w, 'D-001')
      return { world: w, tab: 'match' }
    case 'd22-4':
      w.matchStatus = '已媒合：王伯伯，首次見面第 25 天（週五）早上 7 點，飼主在場'
      return { world: w, tab: 'match', toast: '首次見面已排入' }
    case 'd25-1': {
      const s = (sessionsJson as Session[]).find((x) => x.id === 'S-001')!
      w.sessions = [...w.sessions.filter((x) => x.id !== 'S-001'), { ...s, ownerConfirmed: false, residentConfirmed: true, pointsStatus: 'pending' }]
      return { world: w, tab: 'sessions' }
    }
    case 'd25-2':
      w.sessions = w.sessions.map((x) => (x.id === 'S-001' ? { ...x, ownerConfirmed: true, pointsStatus: 'pending' } : x))
      w.matchStatus = '固定陪伴中：王伯伯，每週 2–3 次，早上 7 點'
      return { world: w, tab: 'sessions', toast: '時數入帳 25 分鐘，點數月底審核' }
    case 'd40-1':
      w.match = requestMatch(w, 'D-001', 'R-002', 'D-002')
      w.pets = w.pets.map((p) => (p.id === 'D-001' ? { ...p, pausedUntilDay: 41 } : p))
      return { world: w, tab: 'match' }
    case 'd40-2':
      return { world: w, tab: 'match', toast: '已向李小姐發出邀請' }
    case 'd41-1': {
      const doudou = byId(w.pets, 'D-032')
      const list = w.sessions.filter((s) => s.id === 'S-901' || s.id === 'S-902')
      const flags: Record<string, string[]> = {}
      for (const s of list) flags[s.id] = detectAnomalies(s, w.sessions, doudou, w.day)
      w.sessions = w.sessions.map((s) => (flags[s.id]?.length ? { ...s, pointsStatus: 'held', anomalyFlags: flags[s.id] } : s))
      w.anomaly = { sessions: list, flags, resolved: false }
      w.todos.push({ id: 't41', text: '處理異常：鄭先生與豆豆兩筆時間重疊', tone: 'info' })
      return { world: w, tab: 'sessions' }
    }
    case 'd60-1': {
      const owner = byId(w.owners, 'O-003')
      const pet = byId(w.pets, 'D-003')
      const p = shouldProposeSafetyCard(owner, pet)
      w.card = { ...makeCard(false), backups: [], stage: 'proposed', reason: `${p.reason}；${pet.name} ${pet.ageYears} 歲` }
      return { world: w, tab: 'safety' }
    }
    case 'd60-2':
      if (w.card) w.card = { ...w.card, backups: makeCard(false).backups, stage: 'inviting' }
      return { world: w, tab: 'safety' }
    case 'd60-3':
      if (w.card) w.card = { ...w.card, backups: makeCard(true).backups, stage: 'done' }
      return { world: w, tab: 'safety', toast: '安心卡完成：兩位後援鄰居已同意' }
    case 'd75-1':
      if (w.card) {
        w.card = { ...w.card, active: true, activatedDay: 75, days: 5 }
        w.roster = buildRoster(w.card, 76, 5)
      }
      w.chiefNotified = true
      return { world: w, tab: 'safety', toast: '已通知林阿嬤、李小姐、張里長' }
    case 'd75-2':
      w.photos = [...w.photos, 76]
      return { world: w, tab: 'safety' }
    case 'd90-1':
      return { world: w, tab: 'overview' }
    case 'd90-2':
      w.donated = true
      return { world: w, tab: 'sessions', toast: '已登記捐出 800 點，月底換成飼料' }
  }
  return { world: w }
}

export function resolveAnomaly(w0: World): World {
  if (!w0.anomaly) return w0
  return {
    ...w0,
    sessions: w0.sessions.filter((s) => s.id !== 'S-902').map((s) => (s.id === 'S-901' ? { ...s, pointsStatus: 'pending', anomalyFlags: [] } : s)),
    anomaly: { ...w0.anomaly, resolved: true },
    todos: w0.todos.map((t) => (t.id === 't41' ? { ...t, done: true } : t)),
  }
}

// 資料型別：與 docs/03_資料模型.md 對應

export type Slot = { weekday: number; start: string; end: string }
export type Pos = { x: number; y: number }

export type Owner = {
  id: string
  name: string
  age: number
  villageId: string
  pos: Pos
  petIds: string[]
  consent: { signed: boolean; identityVerified: boolean }
  livesAlone?: boolean
}

export type Resident = {
  id: string
  name: string
  age: number
  villageId: string
  pos: Pos
  hasSmartphone: boolean
  allergies: string[]
  fears: string[]
  mobility: 'slow' | 'normal' | 'brisk'
  experienceText: string
  preferenceText: string
  availability: Slot[]
  consent: { signed: boolean; identityVerified: boolean }
  openIncident: boolean
  guardianId?: string
}

export type Constraint = { code: string; sourceQuote: string }

export type Pet = {
  id: string
  name: string
  species: 'dog' | 'cat'
  ageYears: number
  weightKg: number
  ownerId: string
  energy: 'low' | 'medium' | 'high'
  temperamentText: string
  constraints: Constraint[]
  walkHabit: Slot[]
  healthDocs: { vaccine: string; chip: string }
  assessment: { status: 'pending' | 'passed' | 'failed'; validUntilDay?: number; notes: string }
  weeklyCap: number
  sessionMaxMinutes: number
  pausedUntilDay?: number
}

export type Signal = { type: string; quote: string }
export type LifeEvent = { type: string; status: 'upcoming' | 'occurred'; sourceQuote: string }

export type Checkin = {
  id: string
  ownerId: string
  day: number
  strainScore: number
  messageText: string
  signals: Signal[]
  lifeEvents: LifeEvent[]
}

export type Session = {
  id: string
  petId: string
  residentId: string
  day: number
  start: string
  end: string
  minutes: number
  ownerConfirmed: boolean
  residentConfirmed: boolean
  petState: 1 | 2 | 3
  anomalyFlags: string[]
  pointsStatus: 'granted' | 'pending' | 'held'
}

export type Level = 'green' | 'yellow' | 'orange' | 'red'

export type GateResult = { code: string; label: string; passed: boolean; detail: string }

export type CompanionRequest = { groupWalk?: boolean; withChildren?: boolean; guardianPresent?: boolean; weekday?: number }

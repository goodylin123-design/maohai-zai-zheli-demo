// 安心卡情境（第 60、75 天）需要的另一個家庭：許奶奶與阿福。人物與資料皆為虛構。
import type { Owner, Pet } from '../domain/types'

export const OWNER_XU: Owner = {
  id: 'O-003',
  name: '許奶奶',
  age: 81,
  villageId: 'V-01',
  pos: { x: -280, y: 260 },
  petIds: ['D-003'],
  consent: { signed: true, identityVerified: true },
  livesAlone: true,
}

export const PET_AFU: Pet = {
  id: 'D-003',
  name: '阿福',
  species: 'dog',
  ageYears: 13,
  weightKg: 11,
  ownerId: 'O-003',
  energy: 'low',
  temperamentText: '13 歲米克斯老犬，走路慢，怕打雷，對人溫和',
  constraints: [
    { code: 'slow_pace_only', sourceQuote: '阿福老了，走比較慢' },
    { code: 'noise_sensitive', sourceQuote: '怕打雷' },
  ],
  walkHabit: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, start: '15:00', end: '15:15' })),
  healthDocs: { vaccine: 'verified', chip: 'verified' },
  assessment: { status: 'passed', validUntilDay: 200, notes: '老犬，適合慢步調陪伴' },
  weeklyCap: 7,
  sessionMaxMinutes: 20,
}

export const OFFICIAL_NOTICE =
  '本作品提供之資訊僅供輔助參考，不能取代獸醫師之診斷、治療或專業建議。貓犬之健康與營養需求可能因個體狀況而異，如有健康疑慮或需要調整飲食與照護方式，請諮詢合格獸醫師。'

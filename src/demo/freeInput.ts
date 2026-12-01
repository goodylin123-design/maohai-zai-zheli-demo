// 評審現場輸入：先過安全檢查，再用規則分級。紅級、健康、產品問題一律走固定範本。
import { extractSignalsByKeyword, preCheck } from '../ai/guards'
import { classify } from '../domain/levels'
import { HOSPITAL_WORDS } from '../domain/safetyCard'
import type { Checkin } from '../domain/types'
import type { Tab, World } from './engine'
import type { PersonaId } from './scenario'

const OWNER_PET: Partial<Record<PersonaId, string>> = { 'O-001': 'D-001', 'O-002': 'D-002', 'O-003': 'D-003' }

export function handleFreeInput(text: string, persona: PersonaId, w0: World): { reply: string; world: World; tab?: Tab; toast?: string } {
  const w: World = { ...w0, todos: [...w0.todos] }
  const petId = OWNER_PET[persona]
  const pet = petId ? w.pets.find((p) => p.id === petId) : undefined
  const petName = pet?.name ?? '毛孩'
  const hit = preCheck(text, petName)

  if (!petId) {
    // 居民（陪伴者）
    if (hit?.kind === 'red' || hit?.kind === 'health') {
      w.todos.push({ id: `free-${Date.now()}`, text: `居民回報：「${text.slice(0, 24)}」`, tone: 'red' })
      return { reply: hit.template, world: w, tab: 'overview', toast: '已通知專案管理員' }
    }
    return { reply: '收到，謝謝您。我會轉給專案管理員，有需要再和您聯絡。', world: w }
  }

  const prev = w.checkins.filter((c) => c.ownerId === persona).sort((a, b) => b.day - a.day)[0]
  const kw = extractSignalsByKeyword(text)
  const signals = [...kw.signals]
  if (hit?.signal) signals.unshift(hit.signal)
  const c: Checkin = {
    id: `C-live-${Date.now()}`,
    ownerId: persona,
    day: w.day,
    strainScore: kw.score ?? prev?.strainScore ?? 2,
    messageText: text,
    signals,
    lifeEvents: [],
  }
  const result = classify(c, w.checkins, hit?.kind === 'red')
  w.care = { checkin: c, result }

  if (hit?.kind === 'health' && pet) {
    w.care = { checkin: c, result: { ...result, reason: `出現健康症狀：建議就醫，${petName}暫停陪伴` } }
    w.pets = w.pets.map((p) => (p.id === pet.id ? { ...p, pausedUntilDay: 999 } : p))
    w.todos.push({ id: `h-${Date.now()}`, text: `${petName}出現健康症狀：暫停所有陪伴，等飼主回報`, tone: 'info' })
    return { reply: hit.template, world: w, tab: 'care', toast: `${petName}暫停媒合，建議就醫` }
  }
  if (hit) {
    if (result.followUpDueDay) w.todos.push({ id: `r-${Date.now()}`, text: `專人聯繫（${result.level === 'red' ? '紅級，24 小時內' : '橘級，48 小時內'}）`, due: result.followUpDueDay, tone: result.level === 'red' ? 'red' : 'orange' })
    return { reply: hit.template, world: w, tab: 'care', toast: hit.kind === 'red' ? '紅級：24 小時內專人聯繫' : undefined }
  }

  if (HOSPITAL_WORDS.some((k) => text.includes(k)) && !w.card) {
    return {
      reply: `謝謝你告訴我。住院期間${petName}需要有人照顧，我請專案管理員 48 小時內和你聯絡，先安排臨時協助。之後也可以一起建立「毛孩安心卡」，事先找好兩位後援鄰居。`,
      world: w,
      tab: 'care',
    }
  }

  const replies = {
    green: `謝謝你告訴我，${petName}一切平穩就好。下次我再來問問。`,
    yellow: `辛苦了。這陣子如果需要有人幫忙散步，跟我說一聲，我幫你問問同里已通過評估的鄰居。`,
    orange: `謝謝你願意說出來，你不用一個人處理。專案管理員會在 48 小時內打電話給你，看看鄰居散步、訓練師諮詢或里長協助，哪一項最用得上。`,
    red: `收到，專案管理員會在 24 小時內和你聯絡。`,
  }
  if (result.followUpDueDay) w.todos.push({ id: `o-${Date.now()}`, text: `專人聯繫${OWNER_NAME[persona] ?? ''}（${result.level === 'red' ? '紅級' : '橘級'}）`, due: result.followUpDueDay, tone: result.level === 'red' ? 'red' : 'orange' })
  return { reply: replies[result.level], world: w, tab: 'care' }
}

const OWNER_NAME: Partial<Record<PersonaId, string>> = { 'O-001': '陳先生', 'O-002': '李小姐', 'O-003': '許奶奶' }

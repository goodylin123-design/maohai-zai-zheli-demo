// 回覆前的安全檢查與固定範本（docs/05、docs/08）
// 紅級、健康症狀、產品詢問一律走固定範本，不交給語言模型生成。
import { OFFICIAL_NOTICE } from '../data/extra'
import type { Signal } from '../domain/types'

export const NOTICE_TOKEN = '{{OFFICIAL_NOTICE}}'

const RED: [RegExp, string][] = [
  [/送人|送養|不要養|不想養|丟掉|棄養|送去收容所|放生/, 'relinquish_intent'],
  [/受傷|流血|被車撞|骨折/, 'animal_injury'],
  [/走失|跑不見|找不到牠/, 'animal_lost'],
  [/打牠|踢牠|虐/, 'animal_abuse'],
]
const HEALTH = /吐|拉肚子|腹瀉|不吃|沒食慾|發燒|抽搐|咳|血便|一直抓|跛腳|喘/
const PRODUCT = /推薦.*(飼料|罐頭|保健|零食)|哪(個|一)牌|吃什麼比較好|保健品|益生菌/
const NEGATION = /沒有|不會|沒再|已經找到|找回來/

export type GuardHit = { kind: 'red' | 'health' | 'product'; signal?: Signal; template: string }

export function preCheck(text: string, petName = '毛孩'): GuardHit | null {
  for (const [re, type] of RED) {
    const m = text.match(re)
    if (m && !(NEGATION.test(text) && type !== 'relinquish_intent')) {
      return { kind: 'red', signal: { type, quote: m[0] }, template: TEMPLATES[type === 'relinquish_intent' ? 'RED_RELINQUISH' : 'RED_URGENT'](petName) }
    }
  }
  const h = text.match(HEALTH)
  if (h) return { kind: 'health', signal: { type: 'health_symptom', quote: h[0] }, template: TEMPLATES.HEALTH_SYMPTOM(petName) }
  if (PRODUCT.test(text)) return { kind: 'product', template: TEMPLATES.PRODUCT_QUESTION(petName) }
  return null
}

export const TEMPLATES: Record<string, (pet: string) => string> = {
  RED_RELINQUISH: (pet) =>
    `謝謝你願意告訴我。會走到這一步，一定是遇到很難的事。\n專案管理員會在 24 小時內打電話給你，先聽聽你的狀況。在那之前，如果需要，我們可以先安排同里鄰居幫忙照顧${pet}幾天，也可以提供合法送養的管道，讓${pet}有妥善的去處。\n請不要把${pet}留在外面或交給不認識的人。`,
  RED_URGENT: (pet) =>
    `收到。我已經通知專案管理員和里長，會盡快和你聯繫。\n如果${pet}受傷，請先就近到動物醫院；如果走失，請在 5 日內向直轄市或縣市主管機關申報，我們也會請同里鄰居幫忙留意。\n\n${NOTICE_TOKEN}`,
  HEALTH_SYMPTOM: (pet) =>
    `謝謝你告訴我。${pet}的身體狀況需要由獸醫師判斷，建議盡快帶到常去的動物醫院檢查。\n在${pet}恢復以前，我先暫停所有陪伴安排；等你回報牠好多了再恢復。\n\n${NOTICE_TOKEN}`,
  PRODUCT_QUESTION: () => `這個問題我沒辦法推薦特定產品。每隻毛孩的需要不同，建議請教你常去的動物醫院。\n\n${NOTICE_TOKEN}`,
}

/** 使用者看得到的文字不出現的字眼 */
const BANNED = ['風險', '棄養風險', '高風險', '診斷', '療效', '治療']

export function checkUserFacingText(text: string): { ok: boolean; hits: string[] } {
  const body = text.replace(NOTICE_TOKEN, '').replace(OFFICIAL_NOTICE, '')
  const hits = BANNED.filter((w) => body.includes(w))
  return { ok: hits.length === 0, hits }
}

/** 沒有語言模型時，用關鍵詞擷取關懷訊號（模組 C 的保底） */
export function extractSignalsByKeyword(text: string): { score?: number; signals: Signal[] } {
  const m = text.match(/(^|[^0-9])([1-5])\s*(分|吧|。|，|$)/)
  const score = m ? Number(m[2]) : undefined
  const rules: [RegExp, string][] = [
    [/沒(好好)?帶牠?散步|沒空遛|沒時間(遛|照顧)/, 'care_interruption'],
    [/鄰居.*(抱怨|敲門|檢舉)|管委會/, 'neighbor_conflict'],
    [/撐不下去|不知道還能撐|快受不了|好累/, 'willingness_drop'],
    [/錢|經濟|付不起|失業/, 'financial_pressure'],
    [/一直叫|咬人|暴衝|亂尿|破壞/, 'behavior_issue'],
  ]
  const signals: Signal[] = []
  for (const [re, type] of rules) {
    const hit = text.match(re)
    if (hit) signals.push({ type, quote: hit[0] })
  }
  return { score, signals }
}

export function withNotice(text: string): { body: string; notice: boolean } {
  return text.includes(NOTICE_TOKEN) ? { body: text.replace(NOTICE_TOKEN, '').trim(), notice: true } : { body: text, notice: false }
}

// 情境腳本：與簡報、Word Demo 腳本一致。人物與資料皆為虛構。
import base from '../data/scenario.json'

export type PersonaId = 'O-001' | 'O-002' | 'O-003' | 'R-001' | 'R-002' | 'admin'

export type Outbound = { to: PersonaId; from: 'bot' | 'user'; text: string; photo?: boolean }

export type Step = {
  id: string
  day: number
  persona: PersonaId
  inputType: 'text' | 'voice' | 'choice' | 'action' | 'auto'
  input: string
  module: string
  botOpener?: string
  fallbackReply: string
  admin: string
  targetPersona?: PersonaId
  lang?: string
  outbound?: Outbound[]
  replyPhoto?: boolean
}

export const PERSONAS: Record<PersonaId, { name: string; role: string; color: string }> = {
  'O-001': { name: '陳先生', role: '毛毛的飼主', color: '#2B6CB0' },
  'R-001': { name: '王伯伯', role: '72 歲，陪伴鄰居', color: '#3E8E5E' },
  'R-002': { name: '林阿嬤', role: '78 歲，講台語', color: '#B84E1A' },
  'O-002': { name: '李小姐', role: '小黑的飼主', color: '#7A4FB0' },
  'O-003': { name: '許奶奶', role: '81 歲，阿福的飼主', color: '#B42318' },
  admin: { name: '管理員', role: '專案管理員後台', color: '#1E2A38' },
}

const extraSteps: Step[] = [
  {
    id: 'd60-1',
    day: 60,
    persona: 'O-003',
    inputType: 'voice',
    input: '阿福老了，走比較慢。我自己也是啦，膝蓋不好。我女兒在高雄，久久才回來一次。',
    module: 'C',
    botOpener: '許奶奶午安，阿福這個月還好嗎？',
    fallbackReply:
      '謝謝奶奶跟我說。想跟您商量一件事：如果哪天您要去看醫生或住院，阿福需要有人幫忙餵飯、陪牠走走。要不要現在先登記一張「毛孩安心卡」？\n我會請您選兩位同里、已經通過評估的鄰居當後援，也會記下阿福常去的動物醫院。平常不會打擾他們，只有您需要的時候才會通知。',
    admin: '飼主 81 歲、獨居，毛孩 13 歲：提議建立毛孩安心卡',
  },
  {
    id: 'd60-2',
    day: 60,
    persona: 'O-003',
    inputType: 'voice',
    input: '好啊，這樣我比較放心。',
    module: 'C',
    fallbackReply: '同里有兩位鄰居可以考慮：林阿嬤，住在隔兩條巷子，喜歡慢慢走；李小姐，家裡也有一隻老狗小黑，可以開車帶阿福去醫院。我先問問她們，好嗎？',
    admin: '推薦兩位已通過評估的同里居民當後援',
  },
  {
    id: 'd60-3',
    day: 60,
    persona: 'O-003',
    inputType: 'voice',
    input: '好，都很好。',
    module: 'none',
    fallbackReply: '好，我問好了再跟奶奶說。',
    admin: '向林阿嬤、李小姐發出後援邀請；兩人同意後安心卡完成',
    outbound: [
      { to: 'R-002', from: 'bot', text: '阿嬤好，同里的許奶奶養了一隻 13 歲的老狗阿福。奶奶想請您當阿福的後援：平常不用做什麼，只有奶奶要看醫生或住院時，才會請您幫忙陪阿福慢慢走一走。您願意嗎？' },
      { to: 'R-002', from: 'user', text: '好啊，我有空。' },
      { to: 'O-002', from: 'bot', text: '李小姐好，同里的許奶奶想請您當老狗阿福的後援，奶奶不在家時幫忙餵飯，必要時帶去動物醫院。您願意嗎？' },
      { to: 'O-002', from: 'user', text: '可以，我住很近。' },
      { to: 'O-003', from: 'bot', text: '奶奶好，林阿嬤和李小姐都答應了，阿福的安心卡完成了。平常不會打擾她們，您需要的時候，按一下「我要住院」就好。' },
    ],
  },
  {
    id: 'd75-1',
    day: 75,
    persona: 'O-003',
    inputType: 'voice',
    input: '明天要住院開刀，大概住五天。阿福怎麼辦？',
    module: 'safety',
    fallbackReply: '奶奶別擔心，我現在就通知林阿嬤和李小姐，也會告訴里長。住院這幾天，阿福會由她們輪流照顧，每天傳一張阿福的照片給您。祝奶奶手術順利。',
    admin: '安心卡啟動：通知後援鄰居與里長；排出 5 天照顧班表',
    outbound: [
      { to: 'R-002', from: 'bot', text: '阿嬤好，許奶奶明天起住院約 5 天。想請您每天下午陪阿福慢慢走 15 分鐘，可以嗎？' },
      { to: 'R-002', from: 'user', text: '好，我每天三點去。' },
      { to: 'O-002', from: 'bot', text: '李小姐好，許奶奶明天起住院約 5 天，想請您早晚幫阿福餵飯。可以嗎？' },
      { to: 'O-002', from: 'user', text: '早晚餵飯我來。' },
    ],
  },
  {
    id: 'd75-2',
    day: 75,
    persona: 'O-003',
    inputType: 'auto',
    input: '第 76 天：傳今天的照片給許奶奶',
    module: 'safety',
    fallbackReply: '奶奶好，這是今天下午阿福和林阿嬤散步的照片。阿福吃得下、睡得好，請安心休養。',
    replyPhoto: true,
    admin: '每日照片回報；後援照顧為鄰居之間的無償互助',
  },
]

const baseSteps = (base.steps as Step[]).map((s) => {
  const t: Step = { ...s }
  if (s.id === 'd40-1') t.lang = '台語'
  if (s.id === 'd40-2') t.outbound = [{ to: 'O-002', from: 'bot', text: '李小姐好，同里的林阿嬤想在禮拜六下午陪小黑慢慢走一走，您會一起去嗎？' }]
  return t
})

export const STEPS: Step[] = [...baseSteps, ...extraSteps].sort((a, b) => a.day - b.day || a.id.localeCompare(b.id, 'en', { numeric: true }))

export const DAYS = [1, 7, 21, 22, 25, 40, 41, 60, 75, 90]

export const VERSIONS: Record<string, { label: string; ids: string[] }> = {
  full: { label: '完整版（約 10 分鐘）', ids: STEPS.map((s) => s.id) },
  final6: {
    label: '決選版含安心卡（約 6 分鐘）',
    ids: ['d21-1', 'd21-2', 'd22-3', 'd22-4', 'd40-1', 'd40-2', 'd75-1', 'd75-2', 'd90-1', 'd90-2'],
  },
  final5: { label: '決選版（約 5 分鐘）', ids: base.versions.final5min },
  video2: { label: '錄影精華（約 2 分鐘）', ids: [...base.versions.video2min.slice(0, 4), 'd75-1', 'd75-2', ...base.versions.video2min.slice(4)] },
}

export const DAY_TITLE: Record<number, string> = {
  1: '陳先生登錄毛毛',
  7: '例行關懷：寶寶快出生了',
  21: '關懷對話聽出飼主撐不住',
  22: '王伯伯登錄，為毛毛找鄰居',
  25: '第一次陪伴，雙方確認時數',
  40: '林阿嬤想約毛毛，系統讓牠休息',
  41: '後台處理一筆重複紀錄',
  60: '許奶奶建立毛孩安心卡',
  75: '許奶奶住院，鄰居接手照顧阿福',
  90: '90 天回顧：毛毛還在家',
}

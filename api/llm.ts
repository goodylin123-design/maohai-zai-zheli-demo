// Vercel Serverless Function：保管金鑰並轉發到語言模型。前端在頁面設定
// window.MAOHAI_LLM_ENDPOINT = '/api/llm' 後即可切換到即時模式。
// 回傳格式固定為 { text }；任何錯誤都讓前端退回預寫回覆。
// 系統提示：只能改寫 fallback 與 facts 裡的內容，不得新增承諾、診斷或產品推薦。

const SYSTEM = `你是「村里毛孩」LINE 小幫手，用繁體中文（台灣用語）回覆，語氣溫和、口語、簡短。
只能使用請求中 fallback 與 facts 提供的事實與行動，不得新增承諾、診斷、用藥或產品推薦。
不要出現「風險」「棄養」等字眼。若 fallback 含 {{OFFICIAL_NOTICE}}，原樣保留在最後一行。`

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' })
  const { userText, fallback, facts } = req.body ?? {}
  const provider = process.env.LLM_PROVIDER
  const model = process.env.LLM_MODEL
  const key = process.env.LLM_API_KEY
  if (!provider || !model || !key) return res.status(200).json({ text: fallback })
  const prompt = `使用者說：「${userText}」\n可用事實：${JSON.stringify(facts ?? {})}\n參考回覆：${fallback}\n請改寫成自然的回覆。`
  try {
    let text = ''
    if (provider === 'anthropic') {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model, max_tokens: 600, system: SYSTEM, messages: [{ role: 'user', content: prompt }] }),
      })
      const j = await r.json()
      text = j?.content?.[0]?.text ?? ''
    } else if (provider === 'openai') {
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt }] }),
      })
      const j = await r.json()
      text = j?.choices?.[0]?.message?.content ?? ''
    }
    return res.status(200).json({ text: text || fallback })
  } catch {
    return res.status(200).json({ text: fallback })
  }
}

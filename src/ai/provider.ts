// 回覆來源：目前用預寫回覆（回放模式）；之後接語言模型只需實作 LiveProvider。
// 語言模型只負責「擷取欄位與訊號」和「把程式選定的行動寫成好讀的句子」，
// 安全閘門、分級、點數一律由 src/domain 的規則決定。

export type ReplyRequest = {
  stepId?: string
  persona: string
  module: string
  userText: string
  /** 程式已決定的事實與行動，語言模型只能引用這些內容 */
  facts?: Record<string, unknown>
  fallback: string
}

export interface ReplyProvider {
  readonly name: string
  reply(req: ReplyRequest): Promise<string>
}

/** 回放：直接使用情境腳本的預寫回覆（上台預設） */
export const replayProvider: ReplyProvider = {
  name: '回放（預寫回覆）',
  async reply(req) {
    return req.fallback
  },
}

/**
 * 即時：呼叫自己的後端 /api/llm（見 api/llm.ts），由後端保管金鑰並轉發到語言模型。
 * 8 秒未回或格式不符，退回預寫回覆。
 */
export function liveProvider(endpoint: string): ReplyProvider {
  return {
    name: '即時（語言模型）',
    async reply(req) {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 8000)
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(req),
          signal: ctrl.signal,
        })
        if (!res.ok) return req.fallback
        const data = (await res.json()) as { text?: string }
        return typeof data.text === 'string' && data.text.trim() ? data.text : req.fallback
      } catch {
        return req.fallback
      } finally {
        clearTimeout(timer)
      }
    },
  }
}

/** 部署時在頁面設定 window.MAOHAI_LLM_ENDPOINT 即可啟用即時模式 */
export function liveEndpoint(): string | null {
  const w = globalThis as unknown as { MAOHAI_LLM_ENDPOINT?: string }
  return w.MAOHAI_LLM_ENDPOINT ?? null
}

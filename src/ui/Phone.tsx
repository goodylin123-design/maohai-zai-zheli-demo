import { useEffect, useRef, useState } from 'react'
import { OFFICIAL_NOTICE } from '../data/extra'
import { PERSONAS, type PersonaId } from '../demo/scenario'

export type Msg = {
  id: string
  from: 'bot' | 'user' | 'system'
  text: string
  day: number
  notice?: boolean
  voice?: { lang?: string }
  photo?: boolean
}

export function Phone(props: { persona: PersonaId; messages: Msg[]; typing: boolean; onSend: (t: string) => void; disabled: boolean }) {
  const { persona, messages, typing, onSend, disabled } = props
  const [draft, setDraft] = useState('')
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' })
  }, [messages.length, typing, persona])

  const p = PERSONAS[persona]
  return (
    <div className="phone">
      <div className="pbar">
        <span className="back">‹</span>
        <div>
          <b>村里毛孩</b>
          <small>
            {p.name}的手機｜{p.role}
          </small>
        </div>
      </div>
      <div className="chat" ref={box}>
        {messages.length === 0 && <p className="empty">按「播放下一句」開始，或直接在下方打字。</p>}
        {messages.map((m) =>
          m.from === 'system' ? (
            <p key={m.id} className="sysline">
              {m.text}
            </p>
          ) : (
            <div key={m.id} className={`row ${m.from}`}>
              {m.from === 'bot' && <div className="avatar">里</div>}
              <div className={`bubble ${m.from}`}>
                {m.voice && (
                  <div className="voice">
                    <span className="wave">▶ ▂▅▇▅▃▆▂▅▇▃</span>
                    <span>語音{m.voice.lang ? `（${m.voice.lang}）` : ''}</span>
                  </div>
                )}
                {m.voice && <small className="stt">系統轉寫</small>}
                {m.photo && <DogPhoto />}
                <span className="txt">{m.text}</span>
                {m.notice && <div className="notice">{OFFICIAL_NOTICE}</div>}
              </div>
            </div>
          ),
        )}
        {typing && (
          <div className="row bot">
            <div className="avatar">里</div>
            <div className="bubble bot typing">
              <i />
              <i />
              <i />
            </div>
          </div>
        )}
      </div>
      <form
        className="inputbar"
        onSubmit={(e) => {
          e.preventDefault()
          const t = draft.trim()
          if (!t) return
          onSend(t)
          setDraft('')
        }}
      >
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={`以${p.name}的身分輸入…`} disabled={disabled} />
        <button disabled={disabled || !draft.trim()}>送出</button>
      </form>
    </div>
  )
}

/** 示意插圖：長輩牽著老狗散步（非真實照片） */
function DogPhoto() {
  return (
    <figure className="photo">
      <svg viewBox="0 0 320 200" role="img" aria-label="示意圖：林阿嬤牽著老狗阿福在巷子裡散步">
        <rect width="320" height="200" fill="#FCE9DC" />
        <circle cx="270" cy="40" r="22" fill="#F5C7A9" />
        <rect y="160" width="320" height="40" fill="#E9D8C0" />
        <rect x="20" y="70" width="70" height="90" fill="#FFFDF9" />
        <polygon points="14,74 55,40 96,74" fill="#D9622B" />
        <rect x="132" y="118" width="12" height="42" rx="5" fill="#1E2A38" />
        <rect x="148" y="118" width="12" height="42" rx="5" fill="#1E2A38" />
        <rect x="126" y="70" width="40" height="56" rx="16" fill="#B84E1A" />
        <circle cx="146" cy="56" r="16" fill="#F2C9A0" />
        <path d="M130,54 Q146,32 162,54 Q156,42 146,41 Q136,42 130,54Z" fill="#C9CCD1" />
        <path d="M164,96 Q190,120 214,128" stroke="#1E2A38" strokeWidth="2" fill="none" />
        <ellipse cx="238" cy="140" rx="34" ry="16" fill="#C98B4A" />
        <circle cx="270" cy="124" r="15" fill="#C98B4A" />
        <ellipse cx="263" cy="112" rx="6" ry="10" fill="#9C6630" />
        <rect x="214" y="148" width="8" height="14" rx="3" fill="#9C6630" />
        <rect x="252" y="148" width="8" height="14" rx="3" fill="#9C6630" />
        <path d="M206,136 Q194,124 200,112" stroke="#C98B4A" strokeWidth="6" fill="none" strokeLinecap="round" />
      </svg>
      <figcaption>第 76 天 15:20｜示意圖</figcaption>
    </figure>
  )
}

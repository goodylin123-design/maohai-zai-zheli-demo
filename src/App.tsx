import { useCallback, useEffect, useReducer, useRef } from 'react'
import { checkUserFacingText, withNotice } from './ai/guards'
import { liveEndpoint, liveProvider, replayProvider, type ReplyProvider } from './ai/provider'
import { dayLabel } from './domain/calendar'
import { applyStepEffect, buildWorld, resolveAnomaly, type Tab, type World } from './demo/engine'
import { handleFreeInput } from './demo/freeInput'
import { DAY_TITLE, DAYS, PERSONAS, STEPS, VERSIONS, type PersonaId, type Step } from './demo/scenario'
import { AdminPanel } from './ui/AdminPanel'
import { Phone, type Msg } from './ui/Phone'

type Pane = 'script' | 'phone' | 'admin'

type State = {
  version: string
  playlist: Step[]
  cursor: number
  opened: Record<string, boolean>
  world: World
  chats: Record<PersonaId, Msg[]>
  persona: PersonaId
  tab: Tab
  pane: Pane
  toast?: { text: string; n: number }
  typing: PersonaId | null
  busy: boolean
  live: boolean
}

type Action =
  | { type: 'jump'; day: number }
  | { type: 'version'; v: string }
  | { type: 'persona'; p: PersonaId }
  | { type: 'tab'; t: Tab }
  | { type: 'pane'; p: Pane }
  | { type: 'msg'; to: PersonaId; msg: Omit<Msg, 'id'> }
  | { type: 'open'; step: Step }
  | { type: 'enterDay'; day: number }
  | { type: 'effect'; world: World; tab?: Tab; toast?: string }
  | { type: 'typing'; p: PersonaId | null }
  | { type: 'busy'; b: boolean }
  | { type: 'advance' }
  | { type: 'resolve' }
  | { type: 'live'; on: boolean }

const emptyChats = (): Record<PersonaId, Msg[]> => ({ 'O-001': [], 'R-001': [], 'R-002': [], 'O-002': [], 'O-003': [], admin: [] })
let msgSeq = 0

function playlistOf(v: string): Step[] {
  const ids = VERSIONS[v].ids
  return STEPS.filter((s) => ids.includes(s.id))
}

function init(version = 'full', day?: number): State {
  const playlist = playlistOf(version)
  const startDay = day ?? playlist[0].day
  let cursor = playlist.findIndex((s) => s.day >= startDay)
  if (cursor < 0) cursor = playlist.length
  const first = playlist[cursor]
  return {
    version,
    playlist,
    cursor,
    opened: {},
    world: buildWorld(startDay),
    chats: emptyChats(),
    persona: first && first.persona !== 'admin' ? first.persona : 'O-001',
    tab: 'overview',
    pane: 'script',
    typing: null,
    busy: false,
    live: false,
  }
}

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'jump':
      return { ...init(s.version, a.day), live: s.live, pane: s.pane }
    case 'version':
      return { ...init(a.v), live: s.live, pane: s.pane }
    case 'persona':
      return { ...s, persona: a.p }
    case 'tab':
      return { ...s, tab: a.t }
    case 'pane':
      return { ...s, pane: a.p }
    case 'msg': {
      const list = s.chats[a.to]
      const last = list[list.length - 1]
      const add: Msg[] = []
      if (!last || last.day !== a.msg.day) add.push({ id: `m${++msgSeq}`, from: 'system', text: dayLabel(a.msg.day), day: a.msg.day })
      add.push({ ...a.msg, id: `m${++msgSeq}` })
      return { ...s, chats: { ...s.chats, [a.to]: [...list, ...add] } }
    }
    case 'open':
      return { ...s, opened: { ...s.opened, [a.step.id]: true } }
    case 'enterDay':
      return { ...s, world: buildWorld(a.day), toast: undefined }
    case 'effect':
      return { ...s, world: a.world, tab: a.tab ?? s.tab, toast: a.toast ? { text: a.toast, n: (s.toast?.n ?? 0) + 1 } : undefined }
    case 'typing':
      return { ...s, typing: a.p }
    case 'busy':
      return { ...s, busy: a.b }
    case 'advance':
      return { ...s, cursor: s.cursor + 1 }
    case 'resolve':
      return { ...s, world: resolveAnomaly(s.world), toast: { text: '已確認為重複：刪除一筆，恢復點數審核', n: (s.toast?.n ?? 0) + 1 } }
    case 'live':
      return { ...s, live: a.on }
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export default function App() {
  const [s, dispatch] = useReducer(reducer, undefined, () => init())
  const ref = useRef(s)
  ref.current = s

  const provider: ReplyProvider = s.live && liveEndpoint() ? liveProvider(liveEndpoint()!) : replayProvider

  const botSay = useCallback(async (to: PersonaId, text: string, day: number, opts: { photo?: boolean; delay?: number } = {}) => {
    dispatch({ type: 'typing', p: to })
    await wait(opts.delay ?? 750)
    dispatch({ type: 'typing', p: null })
    const { body, notice } = withNotice(text)
    const check = checkUserFacingText(body)
    if (!check.ok) console.warn('回覆含禁用字眼：', check.hits)
    dispatch({ type: 'msg', to, msg: { from: 'bot', text: body, notice, photo: opts.photo, day } })
  }, [])

  const next = useCallback(async () => {
    const st = ref.current
    if (st.busy) return
    const step = st.playlist[st.cursor]
    if (!step) return
    dispatch({ type: 'busy', b: true })
    try {
      const shown: PersonaId = step.persona === 'admin' ? (step.targetPersona ?? st.persona) : step.persona
      dispatch({ type: 'persona', p: shown })
      dispatch({ type: 'pane', p: step.inputType === 'action' || step.persona === 'admin' ? 'admin' : 'phone' })
      // 換到新的一天：先切換狀態，有開場訊息就送出，等下一次按鍵
      if (st.world.day !== step.day) {
        dispatch({ type: 'enterDay', day: step.day })
        dispatch({ type: 'tab', t: 'overview' })
        if (step.botOpener) {
          dispatch({ type: 'open', step })
          await botSay(shown, step.botOpener, step.day, { delay: 500 })
        }
        return
      }
      // 先出現系統的開場訊息，等下一次按鍵再送出使用者輸入
      if (step.botOpener && !st.opened[step.id]) {
        dispatch({ type: 'open', step })
        await botSay(shown, step.botOpener, step.day, { delay: 500 })
        return
      }

      if (step.inputType === 'action') {
        dispatch({ type: 'tab', t: step.module === 'B' ? 'match' : 'sessions' })
      } else if (step.inputType !== 'auto') {
        dispatch({ type: 'msg', to: step.persona, msg: { from: 'user', text: step.input, voice: step.inputType === 'voice' ? { lang: step.lang } : undefined, day: step.day } })
      }

      const eff = applyStepEffect(step.id, ref.current.world.day === step.day ? ref.current.world : buildWorld(step.day))
      dispatch({ type: 'effect', world: eff.world, tab: eff.tab, toast: eff.toast })

      if (step.fallbackReply) {
        const text = await provider.reply({ stepId: step.id, persona: step.persona, module: step.module, userText: step.input, fallback: step.fallbackReply })
        await botSay(shown, text, step.inputType === 'auto' ? step.day + 1 : step.day, { photo: step.replyPhoto })
      }
      for (const o of step.outbound ?? []) {
        if (o.from === 'bot') await botSay(o.to, o.text, step.day, { delay: 650 })
        else {
          await wait(600)
          dispatch({ type: 'msg', to: o.to, msg: { from: 'user', text: o.text, day: step.day } })
        }
      }
      dispatch({ type: 'advance' })
    } finally {
      dispatch({ type: 'busy', b: false })
    }
  }, [botSay, provider])

  const sendFree = useCallback(
    async (text: string) => {
      const st = ref.current
      if (st.busy || st.persona === 'admin') return
      dispatch({ type: 'busy', b: true })
      try {
        dispatch({ type: 'msg', to: st.persona, msg: { from: 'user', text, day: st.world.day } })
        const r = handleFreeInput(text, st.persona, st.world)
        dispatch({ type: 'effect', world: r.world, tab: r.tab, toast: r.toast })
        const reply = await provider.reply({ persona: st.persona, module: 'free', userText: text, fallback: r.reply })
        await botSay(st.persona, reply, st.world.day)
      } finally {
        dispatch({ type: 'busy', b: false })
      }
    },
    [botSay, provider],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault()
        next()
      } else if (e.key === 'r' || e.key === 'R') dispatch({ type: 'jump', day: ref.current.playlist[0].day })
      else if (/^[0-9]$/.test(e.key)) {
        const idx = e.key === '0' ? 9 : Number(e.key) - 1
        if (DAYS[idx]) dispatch({ type: 'jump', day: DAYS[idx] })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next])

  const step = s.playlist[s.cursor]
  const dayNow = s.world.day
  const daySteps = s.playlist.filter((x) => x.day === dayNow)
  const toNextDay = !!step && step.day !== dayNow
  const visiblePersonas = (Object.keys(PERSONAS) as PersonaId[]).filter((p) => p !== 'admin')
  const nextLabel = !step
    ? '這個版本播完了'
    : toNextDay
      ? `前往第 ${step.day} 天：${DAY_TITLE[step.day]} →`
      : step.botOpener && !s.opened[step.id]
        ? '開始這一段 →'
        : step.inputType === 'action'
          ? `按下「${step.input}」→`
          : '播放下一句 →'

  return (
    <div className="app" data-pane={s.pane}>
      <header className="top">
        <div className="brand">
          <span>
            毛孩在這<span className="li">里</span>
          </span>
          <small>村里毛孩陪伴計畫｜Demo</small>
        </div>
        <div className="days">
          {DAYS.map((d, i) => (
            <button key={d} className={d === s.world.day ? 'on' : ''} onClick={() => dispatch({ type: 'jump', day: d })} title={`${DAY_TITLE[d]}（鍵盤 ${i === 9 ? 0 : i + 1}）`}>
              第 {d} 天
            </button>
          ))}
        </div>
        <div className="ctl">
          <select value={s.version} onChange={(e) => dispatch({ type: 'version', v: e.target.value })}>
            {Object.entries(VERSIONS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
          <label className={`mode ${liveEndpoint() ? '' : 'off'}`} title={liveEndpoint() ? '' : '尚未設定語言模型端點，使用預寫回覆'}>
            <input type="checkbox" checked={s.live} disabled={!liveEndpoint()} onChange={(e) => dispatch({ type: 'live', on: e.target.checked })} />
            <span className="mode-long">{provider.name}</span>
            <span className="mode-short">{s.live ? '即時' : '回放'}</span>
          </label>
        </div>
      </header>

      <main className="grid">
        <section className="script">
          <p className="dayhead">{dayLabel(dayNow)}</p>
          <h2>{DAY_TITLE[dayNow] ?? ''}</h2>
          <ol className="steps">
            {daySteps.map((x) => {
              const idx = s.playlist.indexOf(x)
              const st = idx < s.cursor ? 'done' : idx === s.cursor ? 'cur' : ''
              return (
                <li key={x.id} className={st}>
                  <b style={{ color: PERSONAS[x.persona].color }}>{PERSONAS[x.persona].name}</b>
                  <span>{x.inputType === 'action' ? `［按下］${x.input}` : x.inputType === 'auto' ? x.input : `「${x.input.length > 28 ? x.input.slice(0, 28) + '…' : x.input}」`}</span>
                </li>
              )
            })}
          </ol>
          <button className="next" onClick={next} disabled={s.busy || !step}>
            {nextLabel}
          </button>
          <p className="hint">鍵盤：→ 或空白鍵播放；1–9、0 跳到各天；R 從頭開始。也可以在手機畫面直接打字，試試系統怎麼回應。</p>
          {daySteps.length === 0 && <p className="muted">這個版本沒有第 {dayNow} 天的段落。</p>}
          {step && !toNextDay && <p className="adminnote">後台會看到：{step.admin}</p>}
        </section>

        <section className="phonecol">
          <div className="ptabs">
            {visiblePersonas.map((p) => (
              <button key={p} className={p === s.persona ? 'on' : ''} style={{ borderColor: PERSONAS[p].color }} onClick={() => dispatch({ type: 'persona', p })}>
                {PERSONAS[p].name}
                {s.chats[p].length > 0 && p !== s.persona && <i className="dot" />}
              </button>
            ))}
          </div>
          <Phone persona={s.persona} messages={s.chats[s.persona]} typing={s.typing === s.persona} onSend={sendFree} disabled={s.busy} />
        </section>

        <section className="admincol">
          <AdminPanel world={s.world} tab={s.tab} onTab={(t) => dispatch({ type: 'tab', t })} onResolve={() => dispatch({ type: 'resolve' })} />
        </section>
      </main>
      {s.toast && (
        <div className="toast" key={s.toast.n}>
          {s.toast.text}
        </div>
      )}
      <div className="dock">
        <button className="next" onClick={next} disabled={s.busy || !step}>
          {nextLabel}
        </button>
        <nav className="mnav" aria-label="切換畫面">
          <button className={s.pane === 'script' ? 'on' : ''} onClick={() => dispatch({ type: 'pane', p: 'script' })}>
            腳本
          </button>
          <button className={s.pane === 'phone' ? 'on' : ''} onClick={() => dispatch({ type: 'pane', p: 'phone' })}>
            對話
          </button>
          <button className={s.pane === 'admin' ? 'on' : ''} onClick={() => dispatch({ type: 'pane', p: 'admin' })}>
            後台
          </button>
        </nav>
      </div>
      <footer className="foot">人物與資料皆為虛構｜等級與安全判斷由規則決定，AI 只負責理解口語與撰寫說明｜回覆不取代獸醫師的診斷與建議</footer>
    </div>
  )
}

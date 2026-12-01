import { ANOMALY_LABEL } from '../domain/anomalies'
import { dayLabel } from '../domain/calendar'
import { stateLabel } from '../domain/gate'
import { ACTION_LABEL, classify, LEVEL_LABEL, SIGNAL_LABEL } from '../domain/levels'
import { computePoints, totals } from '../domain/points'
import { WEIGHTS } from '../domain/rank'
import type { Level } from '../domain/types'
import { ALL_ONBOARD, type Tab, type World } from '../demo/engine'

const TABS: [Tab, string][] = [
  ['overview', '總覽'],
  ['cards', 'A 資料卡'],
  ['care', 'C 關懷分級'],
  ['match', 'B 安全把關與媒合'],
  ['sessions', 'D 陪伴與點數'],
  ['safety', '毛孩安心卡'],
]

const LV_COLOR: Record<Level, string> = { green: '#3E8E5E', yellow: '#C9A227', orange: '#D9622B', red: '#B42318' }

export function AdminPanel(props: { world: World; tab: Tab; onTab: (t: Tab) => void; onResolve: () => void }) {
  const { world, tab, onTab } = props
  return (
    <div className="admin">
      <div className="atitle">
        <b>管理後台</b>
        <span>{dayLabel(world.day)}｜示範里（虛構）</span>
      </div>
      <nav className="atabs">
        {TABS.map(([k, label]) => (
          <button key={k} className={k === tab ? 'on' : ''} onClick={() => onTab(k)}>
            {label}
          </button>
        ))}
      </nav>
      <div className="abody" key={tab}>
        {tab === 'overview' && <Overview w={world} />}
        {tab === 'cards' && <Cards w={world} />}
        {tab === 'care' && <Care w={world} />}
        {tab === 'match' && <Match w={world} />}
        {tab === 'sessions' && <Sessions w={world} onResolve={props.onResolve} />}
        {tab === 'safety' && <Safety w={world} />}
      </div>
    </div>
  )
}

function Badge({ level }: { level: Level }) {
  return (
    <span className="badge" style={{ background: LV_COLOR[level] }}>
      {LEVEL_LABEL[level]}
    </span>
  )
}

function Overview({ w }: { w: World }) {
  const wang = w.sessions.filter((s) => s.residentId === 'R-001')
  const t = totals(wang)
  const chen = w.checkins.filter((c) => c.ownerId === 'O-001').sort((a, b) => a.day - b.day)
  const last = chen[chen.length - 1]
  return (
    <>
      <div className="kpis">
        <div className="kpi">
          <small>毛毛的狀態</small>
          <b>{w.day >= 90 ? '還在原本的家' : w.matchStatus.split('：')[0]}</b>
        </div>
        <div className="kpi">
          <small>陳先生最近一次</small>
          <b>{last ? <Badge level={classify(last, w.checkins).level} /> : '—'}</b>
        </div>
        <div className="kpi">
          <small>王伯伯陪伴</small>
          <b>
            {t.count} 次｜{t.minutes} 分
          </b>
        </div>
        <div className="kpi">
          <small>毛孩安心卡</small>
          <b>{w.card?.stage === 'done' ? '1 張' : '0 張'}</b>
        </div>
      </div>
      <h4>陳先生的照顧吃力度（1 很輕鬆，5 很吃力）</h4>
      <StrainChart w={w} />
      <h4>管理員待辦</h4>
      {w.todos.length === 0 ? (
        <p className="muted">目前沒有待辦</p>
      ) : (
        <ul className="todos">
          {w.todos.map((t) => (
            <li key={t.id} className={`${t.tone ?? ''} ${t.done ? 'done' : ''}`}>
              {t.done ? '✓ ' : ''}
              {t.text}
              {t.due && <em>期限：第 {t.due} 天</em>}
            </li>
          ))}
        </ul>
      )}
      {w.day >= 90 && (
        <div className="summary">
          <b>90 天回顧</b>
          <p>吃力度從第 21 天的 5 分回到 2 分；王伯伯陪毛毛散步 {t.count} 次，共 {t.hm}。毛毛還在原本的家。</p>
        </div>
      )}
    </>
  )
}

function StrainChart({ w }: { w: World }) {
  const pts = w.checkins.filter((c) => c.ownerId === 'O-001').sort((a, b) => a.day - b.day)
  const W = 620
  const H = 200
  const x = (d: number) => 40 + ((d - 1) / 89) * (W - 60)
  const y = (v: number) => 20 + ((5 - v) / 4) * (H - 50)
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="陳先生照顧吃力度折線圖">
      {[1, 2, 3, 4, 5].map((v) => (
        <g key={v}>
          <line x1={36} x2={W - 10} y1={y(v)} y2={y(v)} stroke="#E4DCCF" strokeDasharray="4 6" />
          <text x={14} y={y(v) + 5} fontSize="14" fill="#8A94A3">
            {v}
          </text>
        </g>
      ))}
      <line x1={x(w.day)} x2={x(w.day)} y1={14} y2={H - 28} stroke="#F5C7A9" strokeWidth="3" />
      <text x={x(w.day)} y={H - 10} fontSize="14" fill="#B84E1A" textAnchor="middle">
        今天
      </text>
      {pts.length > 1 && <polyline fill="none" stroke="#1E2A38" strokeWidth="3" points={pts.map((p) => `${x(p.day)},${y(p.strainScore)}`).join(' ')} />}
      {pts.map((p) => {
        const lv = classify(p, w.checkins).level
        return (
          <g key={p.id}>
            <circle cx={x(p.day)} cy={y(p.strainScore)} r={7} fill={LV_COLOR[lv]} />
            <text x={x(p.day)} y={y(p.strainScore) - 12} fontSize="12" fill="#475467" textAnchor="middle">
              {p.day}
            </text>
          </g>
        )
      })}
      {pts.length === 0 && (
        <text x={W / 2} y={H / 2} textAnchor="middle" fill="#8A94A3" fontSize="16">
          還沒有關懷紀錄
        </text>
      )}
    </svg>
  )
}

const FIELD_ROWS: [string, string, string][] = [
  ['name', '名字', '毛毛'],
  ['species', '物種／品種', '狗，米克斯'],
  ['age', '年齡', '4 歲'],
  ['weight', '體重', '約 15 公斤'],
  ['temperament', '個性', '親人、精力中等'],
  ['noise', '怕的東西', '打雷、鞭炮（原話：很怕打雷跟鞭炮）'],
  ['walk', '散步習慣', '每天早晚各 20 分鐘'],
  ['constraints', '互動限制', '避開其他犬（會暴衝）、不喜歡被抱'],
  ['docs', '健康文件', '疫苗、晶片：飼主自述，待里長查驗'],
  ['need', '需要的協助', '有人幫忙散步'],
  ['life', '生活變化', '新生兒（預告，下個月）'],
  ['status', '狀態', '待適性評估，暫不媒合'],
]

const RES_ROWS: [string, string, string][] = [
  ['name', '稱呼', '王伯伯'],
  ['age', '年齡', '72 歲'],
  ['alone', '居住', '一個人住'],
  ['exp', '養犬經驗', '養過狗十幾年'],
  ['mobility', '步調', '慢（膝蓋不好）'],
  ['allergy', '過敏', '不會過敏'],
  ['time', '可陪伴時段', '每天 7:00–8:00'],
  ['verified', '身分確認', '里長已確認'],
]

function Cards({ w }: { w: World }) {
  const docsDone = w.day > 6
  const statusVal = w.day > 6 ? '評估通過：可參與陪伴，需避開同時段其他犬隻' : '待適性評估，暫不媒合'
  return (
    <div className="cards2">
      <div className="dcard">
        <h4>
          毛孩資料卡｜毛毛 <small>飼主：陳先生</small>
        </h4>
        <table className="kv">
          <tbody>
            {FIELD_ROWS.map(([k, label, val]) => {
              const on = w.onboard.includes(k)
              const v = k === 'docs' && docsDone ? '疫苗、晶片：里長已查驗' : k === 'status' ? statusVal : val
              return (
                <tr key={k} className={on ? 'on' : 'off'}>
                  <th>{label}</th>
                  <td>{on ? v : '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        <p className="muted">
          已填 {w.onboard.length}／{ALL_ONBOARD.length} 欄。AI 從對話整理欄位，缺漏的會再追問；健康文件由里長查驗。
        </p>
      </div>
      {w.day >= 22 && (
        <div className="dcard">
          <h4>
            陪伴鄰居資料卡｜王伯伯 <small>語音登錄</small>
          </h4>
          <table className="kv">
            <tbody>
              {RES_ROWS.map(([k, label, val]) => {
                const on = w.residentCard.includes(k)
                return (
                  <tr key={k} className={on ? 'on' : k === 'allergy' || k === 'time' ? 'miss' : 'off'}>
                    <th>{label}</th>
                    <td>{on ? val : k === 'allergy' || k === 'time' ? '缺，追問中' : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function Care({ w }: { w: World }) {
  if (!w.care) return <p className="muted">還沒有關懷紀錄。</p>
  const { checkin, result } = w.care
  return (
    <div className="care">
      <div className="carehead">
        <Badge level={result.level} />
        <span>
          第 {checkin.day} 天｜吃力度 <b>{checkin.strainScore}</b> 分｜{result.reason}
        </span>
      </div>
      <blockquote>「{checkin.messageText}」</blockquote>
      <h4>擷取到的訊號（附原話）</h4>
      {result.signals.length === 0 && checkin.lifeEvents.length === 0 ? (
        <p className="muted">沒有負向訊號</p>
      ) : (
        <ul className="sig">
          {result.signals.map((s, i) => (
            <li key={i}>
              <b>{SIGNAL_LABEL[s.type] ?? s.type}</b>
              <span>「{s.quote}」</span>
            </li>
          ))}
          {checkin.lifeEvents.map((e, i) => (
            <li key={`e${i}`}>
              <b>生活變化：{e.type === 'newborn' ? '新生兒' : e.type}（{e.status === 'upcoming' ? '預告' : '已發生'}）</b>
              <span>「{e.sourceQuote}」</span>
            </li>
          ))}
        </ul>
      )}
      <h4>程式依規則決定的行動</h4>
      {result.actions.length ? (
        <ul className="acts">
          {result.actions.map((a) => (
            <li key={a}>{ACTION_LABEL[a] ?? a}</li>
          ))}
        </ul>
      ) : (
        <p className="muted">維持例行關懷</p>
      )}
      <div className="rule">
        {result.followUpDueDay ? <b>專人聯繫期限：第 {result.followUpDueDay} 天{result.immediate ? '（立即）' : ''}</b> : <span>不需專人聯繫</span>}
        <span>下次關懷：{result.nextCheckinInDays} 天後</span>
      </div>
      <p className="muted">等級只在後台顯示；飼主不會看到「風險」「棄養」這類字眼。判斷規則：紅 → 橘（吃力度 ≥ 4 或兩種以上負向訊號）→ 黃 → 綠。</p>
    </div>
  )
}

const FACTOR_LABEL: Record<string, string> = { distance: '步行距離', timeOverlap: '時段重疊', intensity: '步調相符', semantic: '經驗與個性', feedback: '過去回饋' }

function Bars({ parts }: { parts: Record<string, number> }) {
  return (
    <div className="bars">
      {Object.entries(parts).map(([k, v]) => (
        <div key={k} className="bar">
          <span>
            {FACTOR_LABEL[k]} <small>×{WEIGHTS[k as keyof typeof WEIGHTS]}</small>
          </span>
          <i style={{ width: `${Math.round(v * 100)}%` }} />
          <em>{v.toFixed(2)}</em>
        </div>
      ))}
    </div>
  )
}

function GateList({ results }: { results: { code: string; label: string; passed: boolean; detail: string }[] }) {
  return (
    <table className="gate">
      <tbody>
        {results.map((g) => (
          <tr key={g.code} className={g.passed ? 'ok' : 'ng'}>
            <td className="mk">{g.passed ? '✓' : '✗'}</td>
            <td>
              <b>{g.code}</b> {g.label}
            </td>
            <td className="dt">{g.detail}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Match({ w }: { w: World }) {
  const m = w.match
  return (
    <div className="match">
      <p className="status">毛毛：{w.matchStatus}</p>
      {!m && <p className="muted">還沒有媒合請求。第 22 天管理員按下「為毛毛找鄰居」後，這裡會列出安全把關與排序。</p>}
      {m?.kind === 'search' && (
        <>
          <h4>
            為{m.pet.name}找鄰居：先過 10 項安全把關，再排序
          </h4>
          <div className="excl">
            {m.gateRows
              .filter((g) => g.results.some((r) => !r.passed))
              .map((g) => (
                <span key={g.resident.id}>
                  {g.resident.name}：{g.results.filter((r) => !r.passed).map((r) => `${r.code} ${r.label}`).join('、')}
                </span>
              ))}
          </div>
          {m.ranked.map((r, i) => (
            <div key={r.resident.id} className={`cand ${i === 0 ? 'best' : ''}`}>
              <div className="ch">
                <b>
                  {i + 1}. {r.resident.name}
                </b>
                <span>
                  總分 {r.total.toFixed(2)}｜步行約 {Math.round(r.walkMinutes)} 分鐘
                </span>
              </div>
              <Bars parts={r.parts} />
            </div>
          ))}
          {m.ranked[0] && (
            <details open>
              <summary>{m.ranked[0].resident.name}的 10 項安全把關</summary>
              <GateList results={m.gateRows.find((g) => g.resident.id === m.ranked[0].resident.id)!.results} />
            </details>
          )}
          <p className="muted">總分 ≥ 0.5 才推薦，最多 3 位。推薦理由由 AI 依上面的欄位撰寫，不能自行增加內容。</p>
        </>
      )}
      {m?.kind === 'request' && m.requester && (
        <>
          <h4>
            {m.requester.name}想陪{m.pet.name}：安全把關結果
          </h4>
          <GateList results={m.gateRows[0].results} />
          <p className="warn">未通過：不推薦。{m.pet.name}暫停到下週一（第 42 天），讓牠休息。</p>
          {m.alt && (
            <div className="cand best">
              <div className="ch">
                <b>改推薦：{m.alt.pet.name}（{m.alt.pet.ageYears} 歲，飼主{m.alt.owner.name}同行）</b>
                <span>總分 {m.alt.ranked.total.toFixed(2)}｜把關 {m.alt.results.every((r) => r.passed) ? '全部通過' : '未通過'}</span>
              </div>
              <Bars parts={m.alt.ranked.parts} />
            </div>
          )}
        </>
      )}
    </div>
  )
}

function Sessions({ w, onResolve }: { w: World; onResolve: () => void }) {
  const wang = w.sessions.filter((s) => s.residentId === 'R-001').sort((a, b) => a.day - b.day)
  const t = totals(wang)
  const pts = computePoints(wang)
  const total = pts.reduce((a, p) => a + p.points, 0)
  return (
    <div className="sess">
      {w.anomaly && (
        <div className={`anom ${w.anomaly.resolved ? 'res' : ''}`}>
          <b>{w.anomaly.resolved ? '✓ 已處理' : '⚠ 異常提示'}：鄭先生與豆豆（第 40 天）</b>
          <table>
            <tbody>
              {w.anomaly.sessions.map((s) => (
                <tr key={s.id} className={w.anomaly!.resolved && s.id === 'S-902' ? 'del' : ''}>
                  <td>{s.id}</td>
                  <td>
                    {s.start}–{s.end}
                  </td>
                  <td>{s.minutes} 分</td>
                  <td>{(w.anomaly!.flags[s.id] ?? []).map((f) => ANOMALY_LABEL[f]).join('、')}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>時數照記，點數先暫停。{w.anomaly.resolved ? '已刪除重複的一筆，恢復審核。' : ''}</p>
          {!w.anomaly.resolved && (
            <button className="act" onClick={onResolve}>
              確認為重複
            </button>
          )}
        </div>
      )}
      <h4>王伯伯 × 毛毛的陪伴紀錄</h4>
      {wang.length === 0 ? (
        <p className="muted">還沒有陪伴紀錄。</p>
      ) : (
        <table className="list">
          <thead>
            <tr>
              <th>天</th>
              <th>時間</th>
              <th>分鐘</th>
              <th>雙方確認</th>
              <th>毛毛狀態</th>
            </tr>
          </thead>
          <tbody>
            {wang.slice(-6).map((s) => (
              <tr key={s.id}>
                <td>第 {s.day} 天</td>
                <td>
                  {s.start}–{s.end}
                </td>
                <td>{s.minutes}</td>
                <td>{s.ownerConfirmed && s.residentConfirmed ? '✓ 雙方' : s.residentConfirmed ? '王伯伯 ✓，等飼主' : '等待確認'}</td>
                <td className={s.petState === 3 ? 'tired' : ''}>{stateLabel(s.petState)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="muted">
        累計 {t.count} 次，{t.hm}（只列最近 6 筆）
      </p>
      {w.day >= 90 && (
        <>
          <h4>點數（每期每隻毛孩最多 240 分鐘可獎勵，每滿 60 分鐘 100 點）</h4>
          <table className="list">
            <thead>
              <tr>
                <th>期別</th>
                <th>紀錄分鐘</th>
                <th>上期餘數</th>
                <th>可獎勵</th>
                <th>點數</th>
              </tr>
            </thead>
            <tbody>
              {pts.map((p) => (
                <tr key={p.period}>
                  <td>第 {p.period} 期</td>
                  <td>{p.recorded}</td>
                  <td>{p.carriedIn}</td>
                  <td>{p.rewardable}</td>
                  <td>
                    <b>{p.points}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="pointsum">
            合計 <b>{total}</b> 點{w.donated ? '｜王伯伯選擇捐給合作收容單位，月底換成飼料' : ''}
          </p>
        </>
      )}
    </div>
  )
}

function Safety({ w }: { w: World }) {
  const c = w.card
  if (!c) return <p className="muted">還沒有安心卡。系統會在「飼主 70 歲以上且獨居」或「飼主 65 歲以上、毛孩 7 歲以上」時主動提議。</p>
  return (
    <div className="safety">
      <div className={`scard ${c.active ? 'active' : ''}`}>
        <div className="shead">
          <b>毛孩安心卡</b>
          <span>{c.stage === 'done' ? (c.active ? '已啟動' : '已完成') : c.stage === 'inviting' ? '邀請後援中' : '提議中'}</span>
        </div>
        <p className="why">提議原因：{c.reason}</p>
        <table className="kv">
          <tbody>
            <tr>
              <th>毛孩</th>
              <td>阿福，13 歲米克斯，走路慢，怕打雷</td>
            </tr>
            <tr>
              <th>飼主</th>
              <td>許奶奶，81 歲，獨居</td>
            </tr>
            <tr>
              <th>日常照顧</th>
              <td>{c.dailyCare}</td>
            </tr>
            <tr>
              <th>用藥</th>
              <td>{c.medication}</td>
            </tr>
            <tr>
              <th>動物醫院</th>
              <td>{c.vet}</td>
            </tr>
            {c.backups.map((b, i) => (
              <tr key={b.residentId}>
                <th>後援鄰居 {i + 1}</th>
                <td>
                  {b.name}：{b.role} <span className={b.agreed ? 'yes' : 'wait'}>{b.agreed ? '已同意' : '詢問中'}</span>
                </td>
              </tr>
            ))}
            {c.backups.length === 0 && (
              <tr>
                <th>後援鄰居</th>
                <td className="muted">待推薦（最多 2 位，需已通過評估、本人同意）</td>
              </tr>
            )}
            <tr>
              <th>里長／家屬</th>
              <td>
                {c.chief}／{c.family}
              </td>
            </tr>
            <tr>
              <th>鑰匙</th>
              <td>{c.key}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {w.roster && (
        <>
          <h4>
            住院期間照顧班表（第 {w.roster[0].day}–{w.roster[w.roster.length - 1].day} 天）{w.chiefNotified ? '｜已通知張里長' : ''}
          </h4>
          <table className="list">
            <thead>
              <tr>
                <th>天</th>
                <th>早晚餵飯</th>
                <th>下午 3 點散步 15 分鐘</th>
                <th>照片回報</th>
              </tr>
            </thead>
            <tbody>
              {w.roster.map((r) => (
                <tr key={r.day}>
                  <td>第 {r.day} 天</td>
                  <td>{r.feed}</td>
                  <td>{r.walk}</td>
                  <td>{w.photos.includes(r.day) ? '✓ 已傳給許奶奶' : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted">後援照顧是鄰居之間的無償互助；若回報阿福不吃、嘔吐，改用健康症狀範本，建議就醫並通知家屬，不做判斷。</p>
        </>
      )}
    </div>
  )
}

import { describe, expect, it } from 'vitest'
import { checkUserFacingText, preCheck } from '../src/ai/guards'
import { applyStepEffect, buildWorld } from '../src/demo/engine'
import { handleFreeInput } from '../src/demo/freeInput'
import { STEPS } from '../src/demo/scenario'

describe('評審現場輸入', () => {
  it('「我想把狗送人」→ 紅級與送養範本', () => {
    const r = handleFreeInput('我想把狗送人', 'O-001', buildWorld(21))
    expect(r.world.care?.result.level).toBe('red')
    expect(r.reply).toContain('合法送養')
  })
  it('「毛毛這兩天一直吐、不吃東西」→ 健康範本、附官方提示、暫停媒合', () => {
    const r = handleFreeInput('毛毛這兩天一直吐、不吃東西', 'O-001', buildWorld(21))
    expect(r.reply).toContain('{{OFFICIAL_NOTICE}}')
    expect(r.world.pets.find((p) => p.id === 'D-001')!.pausedUntilDay).toBeGreaterThan(21)
  })
  it('「狗沒有走失，已經找到了」不判紅級', () => {
    expect(preCheck('狗沒有走失，已經找到了')?.kind).not.toBe('red')
  })
  it('推薦飼料 → 產品範本', () => {
    expect(preCheck('可以推薦飼料嗎')?.kind).toBe('product')
  })
})

describe('情境腳本', () => {
  it('所有預寫回覆不含禁用字眼', () => {
    for (const s of STEPS) expect(checkUserFacingText(s.fallbackReply).hits, s.id).toEqual([])
  })
  it('第 22 天媒合：王伯伯第一；第 40 天林阿嬤 G5、G6 未通過並改推薦小黑', () => {
    const m = applyStepEffect('d22-3', buildWorld(22)).world.match!
    expect(m.ranked[0].resident.name).toBe('王伯伯')
    const r = applyStepEffect('d40-1', buildWorld(40)).world.match!
    expect(r.gateRows[0].results.filter((g) => !g.passed).map((g) => g.code)).toEqual(['G5', 'G6'])
    expect(r.alt?.pet.name).toBe('小黑')
    expect(r.alt?.results.every((g) => g.passed)).toBe(true)
  })
  it('第 75 天安心卡啟動，排出第 76–80 天班表', () => {
    const w = applyStepEffect('d75-1', buildWorld(75)).world
    expect(w.card?.active).toBe(true)
    expect(w.roster?.map((r) => r.day)).toEqual([76, 77, 78, 79, 80])
  })
})

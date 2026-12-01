// 日曆：第 1 天 = 2027-03-02（週二）
export const START_DATE = '2027-03-02'
const WEEKDAY_ZH = ['日', '一', '二', '三', '四', '五', '六']

export function dateOfDay(day: number, start = START_DATE): Date {
  const d = new Date(start + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + day - 1)
  return d
}

/** 0 = 週日 … 6 = 週六（與 JS getDay 相同） */
export function weekdayOfDay(day: number): number {
  return dateOfDay(day).getUTCDay()
}

export function weekdayZh(day: number): string {
  return WEEKDAY_ZH[weekdayOfDay(day)]
}

export function dayLabel(day: number): string {
  const d = dateOfDay(day)
  return `第 ${day} 天｜${d.getUTCMonth() + 1}/${d.getUTCDate()}（週${weekdayZh(day)}）`
}

/** 一週為週一到週日，回傳該週週一與週日的天數 */
export function weekRange(day: number): [number, number] {
  const wd = weekdayOfDay(day)
  const offset = (wd + 6) % 7 // 週一為 0
  const monday = day - offset
  return [monday, monday + 6]
}

/** 點數期別：1–30 第 1 期，31–60 第 2 期，61–90 第 3 期 */
export function periodOfDay(day: number): number {
  return Math.floor((day - 1) / 30) + 1
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

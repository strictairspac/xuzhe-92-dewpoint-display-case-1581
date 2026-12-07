import type { Grade, Item, Parameters, QueueEntry, Result, Tone } from '../core/types'
import { effectiveRows, type EffectiveRow } from './readings'

const read = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : NaN
const temperature = (value: number) => `${value.toFixed(1)} ℃`
export const signed = (value: number) => `${value > 0 ? '+' : ''}${temperature(value)}`
export const round1 = (value: number) => Math.round(value * 10) / 10

const CN_DIGITS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十']
/** 名次中文标签：1 → 第一，3 → 第三，超出十按阿拉伯数字 */
export function rankLabel(rank: number | null): string {
  if (rank === null) return '缺测'
  return '第' + (CN_DIGITS[rank - 1] ?? String(rank))
}

/** Magnus 公式：由空气温度（℃）与相对湿度（%）估算露点（℃） */
export function dewPoint(air: number, rhPercent: number): number {
  const rh = Math.min(100, Math.max(0, rhPercent))
  const gamma = Math.log(rh / 100) + 17.62 * air / (243.12 + air)
  return rh === 100 ? air : 243.12 * gamma / (17.62 - gamma)
}

export function gradeFor(margin: number, reserve: number): Grade {
  if (margin <= 0) return 'dew'
  if (margin < reserve) return 'watch'
  return 'ok'
}

export const gradeLabel: Record<Grade, string> = {
  dew: '达到露点',
  watch: '待复测',
  ok: '余量充足',
  missing: '缺测',
}

export const gradeTone: Record<Grade, Tone> = {
  dew: 'danger',
  watch: 'warn',
  ok: 'good',
  missing: 'neutral',
}

type ComputedRow = EffectiveRow & {
  airValue: number
  rhValue: number
  surfaceValue: number
  dew: number
  margin: number
  grade: Grade
}

function computeRow(row: EffectiveRow, parameters: Parameters): ComputedRow | null {
  const airDelta = read(parameters.airDelta)
  const rhDelta = read(parameters.rhDelta)
  const surfaceDelta = read(parameters.surfaceDelta)
  const reserve = read(parameters.reserve)
  const controlsValid = [airDelta, rhDelta, surfaceDelta, reserve].every(Number.isFinite) && reserve >= 0
  if (!row.valid || row.air === null || row.rh === null || row.surface === null) return null
  if (!controlsValid) return null
  const sensorRh = row.rh
  const rh = Math.min(100, sensorRh + rhDelta)
  const air = row.air + airDelta
  const surface = row.surface + surfaceDelta
  if (sensorRh <= 0 || sensorRh > 100 || air < -20 || air > 50 || rh <= 0) return null
  const dew = dewPoint(air, rh)
  const margin = surface - dew
  if (!Number.isFinite(margin)) return null
  return { ...row, airValue: air, rhValue: rh, surfaceValue: surface, dew, margin, grade: gradeFor(margin, reserve) }
}

function toQueueEntry(row: ComputedRow, rank: number | null, reserve: number): QueueEntry {
  return {
    rank,
    rankLabel: rankLabel(rank),
    pointId: row.id,
    name: row.name,
    group: row.group,
    margin: row.margin,
    marginText: signed(row.margin),
    margin1: round1(row.margin),
    dewPoint: row.dew,
    air: row.airValue,
    rh: row.rhValue,
    surface: row.surfaceValue,
    rawSurface: row.rawSurface,
    calibrationOffset: row.calibrationOffset,
    calibrated: row.calibrationOffset !== 0,
    reserve,
    grade: row.grade,
    round: row.round,
    sampledAt: row.sampledAt,
    readingId: row.reading?.id ?? null,
  }
}

export function evaluateRows(rows: EffectiveRow[], parameters: Parameters): Result {
  const reserve = read(parameters.reserve)
  const reserveValid = Number.isFinite(reserve) && reserve >= 0
  const line = reserveValid ? reserve : 0
  const computed = rows.map(row => ({ row, computed: computeRow(row, parameters) }))
  const ok = computed.flatMap(item => item.computed ? [item.computed] : [])

  // 复测顺序：有有效余量的表面按余量从低到高；缺测表面单独列在队尾
  const ranked = [...ok].sort((a, b) => a.margin - b.margin || a.id.localeCompare(b.id))
  const queue: QueueEntry[] = ranked.map((row, index) => toQueueEntry(row, index + 1, line))
  for (const { row, computed: value } of computed) {
    if (!value) {
      queue.push({
        rank: null, rankLabel: rankLabel(null), pointId: row.id, name: row.name, group: row.group,
        margin: null, marginText: '缺测', margin1: null, dewPoint: null,
        air: row.air, rh: row.rh, surface: row.surface, rawSurface: row.rawSurface,
        calibrationOffset: row.calibrationOffset, calibrated: row.calibrationOffset !== 0,
        reserve: line, grade: 'missing', round: row.round, sampledAt: row.sampledAt,
        readingId: row.reading?.id ?? null,
      })
    }
  }

  const measured = ok.map(row => row.margin)
  const wet = ok.filter(row => row.grade === 'dew').length
  const close = ok.filter(row => row.grade === 'watch').length
  const missing = rows.length - ok.length
  const headline = wet ? '有表面达到露点' : close ? '部分测点需复测' : missing ? '测温记录待补全' : measured.length ? '所有测点余量充足' : '暂无测温点'
  const summary = `按采样时间最新的有效读数核对 ${rows.length} 处表面：达到露点 ${wet} 处，余量低于复测线 ${close} 处，无有效读数 ${missing} 处；复测顺序按余量从低到高排列。`

  return {
    headline,
    summary,
    metrics: [
      { label: '最低表温余量', value: measured.length ? signed(Math.min(...measured)) : '待采样', detail: '最新有效表温减露点温度' },
      { label: '达到露点', value: `${wet} 处`, detail: '先记录并复测这些表面' },
      { label: '低于复测余量线', value: `${close} 处`, detail: reserveValid ? `正余量低于 ${temperature(line)}` : '复测线需校正' },
    ],
    findings: queue.map(entry => {
      if (entry.grade === 'missing') {
        return {
          id: entry.pointId, title: entry.name,
          detail: '该表面缺少采样时间明确的有效读数，请补录空气温湿与表温后重新校核。',
          value: '读数无效', tone: 'neutral' as Tone,
        }
      }
      const detail = `空气 ${temperature(entry.air ?? 0)}，湿度 ${(entry.rh ?? 0).toFixed(1)}%，表面 ${temperature(entry.surface ?? 0)}${entry.calibrated ? `（含校准 ${entry.calibrationOffset > 0 ? '+' : ''}${entry.calibrationOffset.toFixed(1)} ℃）` : ''}，估算露点 ${temperature(entry.dewPoint ?? 0)}；采样 ${entry.sampledAt ? new Date(entry.sampledAt).toLocaleString('zh-CN') : '时间未知'}。`
      return {
        id: entry.pointId, title: `${entry.rank}. ${entry.name}`,
        detail,
        value: `${entry.marginText} · ${gradeLabel[entry.grade]}`,
        tone: gradeTone[entry.grade],
      }
    }),
    plot: {
      title: '各测点表温减露点（按余量升序）', unit: '℃', variant: 'bars',
      marks: queue.flatMap(entry => entry.margin === null
        ? []
        : [{ label: entry.name, value: entry.margin, limit: line, group: entry.group, rank: entry.rank }]),
    },
    queue,
  }
}

/** 面向表面测点集合的校核入口 */
export function evaluatePoints(points: Item[], parameters: Parameters, selectedIds?: string[]): Result {
  return evaluateRows(effectiveRows(points, selectedIds), parameters)
}

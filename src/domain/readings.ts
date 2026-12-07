import { validateFields } from '../core/validation'
import { fields } from './records'
import type { Item, Reading } from '../core/types'

/** 读数是否为有效读数：三个数值字段齐全、有限且落在录入量程内 */
export function readingIsValid(reading: Reading): boolean {
  return validateFields(fields, reading.values) === ''
}

export function readingTime(reading: Reading): number {
  const time = Date.parse(reading.sampledAt)
  return Number.isFinite(time) ? time : Number.NEGATIVE_INFINITY
}

/**
 * 每个表面按采样时间最新的有效读数判断。
 * 录入顺序（先晚测后补早测）不参与判定；时间相同取编号较小者，保证确定性。
 */
export function latestReading(point: Item): Reading | undefined {
  const valid = point.readings.filter(readingIsValid)
  if (!valid.length) return undefined
  return [...valid].sort((a, b) => readingTime(b) - readingTime(a) || a.id.localeCompare(b.id))[0]
}

export type EffectiveRow = {
  id: string
  name: string
  group: string
  note: string
  reading: Reading | null
  sampledAt: string | null
  round: Reading['round'] | null
  /** 原始表温（未加校准） */
  rawSurface: number | null
  /** 校准偏移 */
  calibrationOffset: number
  /** 参与计算的空气/湿度/表温（表温已叠加校准） */
  air: number | null
  rh: number | null
  surface: number | null
  valid: boolean
  invalidReason: string
}

/** 把表面测点展开为校核行：每点一行，取最新有效读数并叠加校准修正 */
export function effectiveRows(points: Item[], selectedIds?: string[]): EffectiveRow[] {
  const selected = selectedIds ? new Set(selectedIds) : undefined
  return points
    .filter(point => !selected || selected.has(point.id))
    .map(point => {
      const offset = Number.isFinite(point.calibration?.offset) ? Number(point.calibration?.offset) : 0
      const latest = latestReading(point)
      if (!latest) {
        return {
          id: point.id, name: point.name, group: point.group, note: point.note,
          reading: null, sampledAt: null, round: null,
          rawSurface: null, calibrationOffset: offset,
          air: null, rh: null, surface: null, valid: false,
          invalidReason: '该表面没有采样时间明确的有效读数。',
        }
      }
      const air = Number(latest.values.air)
      const rh = Number(latest.values.rh)
      const rawSurface = Number(latest.values.surface)
      const surface = rawSurface + offset
      const numeric = [air, rh, rawSurface, surface].every(Number.isFinite)
      return {
        id: point.id, name: point.name, group: point.group, note: point.note,
        reading: latest, sampledAt: latest.sampledAt, round: latest.round,
        rawSurface, calibrationOffset: offset,
        air: numeric ? air : null, rh: numeric ? rh : null, surface: numeric ? surface : null,
        valid: numeric,
        invalidReason: numeric ? '' : '读数数值不完整或不是有限数值。',
      }
    })
}

/** 同一批读数（含方案参数与校准状态）的指纹，用于重跑校核去重 */
export function batchFingerprint(
  points: Item[],
  selectedIds: string[],
  parameters: Record<string, unknown>,
  scenario: string,
): string {
  const paramKey = Object.keys(parameters).sort().map(key => `${key}=${String(parameters[key])}`).join('&')
  const parts = [scenario, paramKey]
  for (const id of [...selectedIds].sort()) {
    const point = points.find(item => item.id === id)
    const latest = point ? latestReading(point) : undefined
    parts.push([
      id,
      latest?.id ?? '-',
      latest?.sampledAt ?? '-',
      JSON.stringify(latest?.values ?? {}),
      String(point?.calibration?.offset ?? 0),
    ].join('|'))
  }
  return parts.join(' ;; ')
}

/** datetime-local 输入值（浏览器本地时区）转 ISO */
export function localInputToIso(value: string): string {
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? date.toISOString() : new Date().toISOString()
}

/** ISO 转 datetime-local 输入值（浏览器本地时区，分钟精度） */
export function isoToLocalInput(iso: string): string {
  const date = new Date(iso)
  if (!Number.isFinite(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function nowLocalInput(): string {
  return isoToLocalInput(new Date().toISOString())
}

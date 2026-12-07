import { controls } from '../domain/controls'
import { createSeedPoints, fields } from '../domain/records'
import { evaluatePoints } from '../domain/analysis'
import { batchFingerprint, localInputToIso } from '../domain/readings'
import { ticketFromRun } from './drift'
import { readState, writeState } from './storage'
import { validateFields } from './validation'
import type { Calibration, Handoff, Item, Parameters, Reading, Role, Snapshot, State } from './types'

export type RunOutcome =
  | { ok: true; run: Snapshot; reused: boolean }
  | { ok: false; error: string }

export type PointInput = {
  id?: string
  name: string
  group: string
  note: string
  /** 新建测点时的第一条读数 */
  initialReading?: { round: Reading['round']; sampledAt: string; values: Record<string, number | string>; note?: string }
}

function seedState(): State {
  return { version: 2, items: structuredClone(createSeedPoints()), runs: [], handoffs: [], role: 'operator' }
}

export function createWorkspace() {
  let current: State = readState() ?? seedState()
  const observers = new Set<() => void>()

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    /** 恢复首次打开时的六处表面样例（清空演算与交接单） */
    resetDemo() { return commit(seedState()) },

    savePoint(input: PointInput): string {
      if (current.role !== 'operator') return '只有录入员可以维护测温记录。'
      const name = input.name.trim()
      const group = input.group.trim()
      if (!name || !group) return '请填写记录名称和分组。'
      if (input.id) {
        const exists = current.items.some(item => item.id === input.id)
        if (!exists) return '该测温点已不存在，请刷新后重试。'
        return commit({
          ...current,
          items: current.items.map(item => item.id === input.id
            ? { ...item, name, group, note: input.note.trim() }
            : item),
        })
      }
      const point: Item = {
        id: crypto.randomUUID(),
        name, group, note: input.note.trim(),
        readings: [],
        calibration: null,
      }
      if (input.initialReading) {
        const raw = input.initialReading
        const values = { ...raw.values }
        const error = validateFields(fields, values)
        if (error) return error
        if (!Number.isFinite(Date.parse(raw.sampledAt))) return '请填写有效的采样时间。'
        const reading: Reading = {
          id: crypto.randomUUID(),
          round: raw.round,
          sampledAt: raw.sampledAt,
          values: { air: Number(values.air), rh: Number(values.rh), surface: Number(values.surface) },
          note: raw.note?.trim() || undefined,
        }
        point.readings = [reading]
      }
      return commit({ ...current, items: [...current.items, point] })
    },

    saveReading(pointId: string, reading: Reading): string {
      if (current.role !== 'operator') return '只有录入员可以补录或修改读数。'
      const point = current.items.find(item => item.id === pointId)
      if (!point) return '该测温点已不存在。'
      const error = validateFields(fields, reading.values)
      if (error) return error
      if (!Number.isFinite(Date.parse(reading.sampledAt))) return '请填写有效的采样时间。'
      const normalized: Reading = {
        ...reading,
        values: { air: Number(reading.values.air), rh: Number(reading.values.rh), surface: Number(reading.values.surface) },
        note: reading.note?.trim() || undefined,
      }
      const exists = point.readings.some(item => item.id === normalized.id)
      const readings = exists
        ? point.readings.map(item => item.id === normalized.id ? normalized : item)
        : [...point.readings, normalized]
      return commit({
        ...current,
        items: current.items.map(item => item.id === pointId ? { ...item, readings } : item),
      })
    },

    deleteReading(pointId: string, readingId: string): string {
      if (current.role !== 'operator') return '只有录入员可以删除读数。'
      return commit({
        ...current,
        items: current.items.map(item => item.id === pointId
          ? { ...item, readings: item.readings.filter(reading => reading.id !== readingId) }
          : item),
      })
    },

    removePoint(id: string): string {
      if (current.role !== 'operator') return '只有录入员可以删除测温点。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },

    /** 校准修正：offset 为叠加到最新有效表温上的偏移量（℃） */
    calibrate(pointId: string, offset: number, note: string): string {
      if (current.role === 'reader') return '访客仅可查看已有结论，不能进行校准修正。'
      if (!Number.isFinite(offset) || offset < -20 || offset > 20) return '校准偏移应在 -20.0 ～ +20.0 ℃ 之间。'
      const point = current.items.find(item => item.id === pointId)
      if (!point) return '该测温点已不存在。'
      const calibration: Calibration = {
        offset: Math.round(offset * 100) / 100,
        at: new Date().toISOString(),
        note: note.trim() || '仪表校准修正',
      }
      return commit({
        ...current,
        items: current.items.map(item => item.id === pointId ? { ...item, calibration } : item),
      })
    },

    clearCalibration(pointId: string): string {
      if (current.role === 'reader') return '访客仅可查看已有结论，不能清除校准。'
      return commit({
        ...current,
        items: current.items.map(item => item.id === pointId ? { ...item, calibration: null } : item),
      })
    },

    run(parameters: Parameters, scenario: string, selectedIds: string[]): RunOutcome {
      if (current.role === 'reader') return { ok: false, error: '访客仅可查看已有结论。' }
      const ids = selectedIds.filter(id => current.items.some(item => item.id === id))
      if (!ids.length) return { ok: false, error: '请至少选择一个表面测点。' }
      const error = validateFields(controls, parameters)
      if (error) return { ok: false, error }
      try {
        const fingerprint = batchFingerprint(current.items, ids, parameters, scenario)
        // 同一批读数、同一参数与方案重跑：复用现有结论，不重复增加演算记录
        const existing = current.runs.find(run => run.fingerprint === fingerprint)
        if (existing) return { ok: true, run: existing, reused: true }

        const result = evaluatePoints(current.items, parameters, ids)
        const run: Snapshot = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: current.items.filter(item => ids.includes(item.id)).map(item => `${item.name} · ${item.id}`),
          pointIds: ids,
          fingerprint,
          result,
        }
        const commitError = commit({ ...current, runs: [run, ...current.runs] })
        if (commitError) return { ok: false, error: commitError }
        return { ok: true, run, reused: false }
      } catch {
        return { ok: false, error: '演算未完成，请检查当前输入和参数。' }
      }
    },

    sign(runId: string, note: string): string {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      const run = current.runs.find(item => item.id === runId)
      if (!run) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      const at = new Date().toISOString()
      const handoff: Handoff = {
        runId,
        at,
        note: note.trim(),
        ticket: ticketFromRun(run, note.trim(), at, current.role),
      }
      return commit({ ...current, handoffs: [handoff, ...current.handoffs] })
    },
  }
}

export const workspace = createWorkspace()

// 便于离线脚本与自动化核对：暴露同一工作区实例
if (typeof window !== 'undefined') {
  (window as unknown as { __xuzhe?: unknown }).__xuzhe = {
    workspace,
    localInputToIso,
  }
}

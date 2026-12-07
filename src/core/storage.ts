import { meta } from './workspace'
import { ticketFromRun } from './drift'
import type { Handoff, Item, Reading, Role, Snapshot, State } from './types'

const key = meta.slug + ':workspace:v1'

function migrateV1(data: Record<string, unknown>): State {
  const now = new Date().toISOString()
  const rawItems = Array.isArray(data.items) ? (data.items as Record<string, unknown>[]) : []
  const items: Item[] = rawItems.map(raw => {
    const values = (raw.values ?? {}) as Record<string, unknown>
    const reading: Reading = {
      id: 'R-' + String(raw.id ?? 'item') + '-migrated',
      round: 'morning',
      sampledAt: now,
      values: { air: Number(values.air ?? 22), rh: Number(values.rh ?? 55), surface: Number(values.surface ?? 20) },
      note: '由旧版单读数记录迁移。',
    }
    return {
      id: String(raw.id ?? crypto.randomUUID()),
      name: String(raw.name ?? '未命名测点'),
      group: String(raw.group ?? '未分组'),
      note: String(raw.note ?? ''),
      readings: [reading],
      calibration: null,
    }
  })

  const rawRuns = Array.isArray(data.runs) ? (data.runs as Snapshot[]) : []
  const runs: Snapshot[] = rawRuns.map(run => ({
    ...run,
    pointIds: Array.isArray(run.pointIds) && run.pointIds.length
      ? run.pointIds
      : (Array.isArray(run.inputs) ? run.inputs.map(text => String(text).split(' · ').at(-1) ?? '') : []).filter(Boolean),
    fingerprint: typeof run.fingerprint === 'string' ? run.fingerprint : '',
  }))

  const rawHandoffs = Array.isArray(data.handoffs) ? (data.handoffs as Handoff[]) : []
  const handoffs: Handoff[] = rawHandoffs.map(handoff => {
    if (handoff.ticket?.queue?.length) return handoff
    const run = runs.find(item => item.id === handoff.runId)
    if (!run) return handoff
    return {
      runId: handoff.runId,
      at: handoff.at,
      note: handoff.note,
      ticket: ticketFromRun(run, handoff.note ?? '', handoff.at, 'reviewer' as Role),
    }
  })

  const role = ['operator', 'reviewer', 'reader'].includes(String(data.role)) ? (data.role as Role) : 'operator'
  return { version: 2, items, runs, handoffs, role }
}

function isValidV2(data: Record<string, unknown>): data is State {
  if (data.version !== 2) return false
  if (!Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return false
  if (!['operator', 'reviewer', 'reader'].includes(String(data.role))) return false
  const itemsOk = (data.items as unknown[]).every(raw => {
    const item = raw as Partial<Item> | null
    return !!item && typeof item.id === 'string' && typeof item.name === 'string' && Array.isArray(item.readings)
  })
  const runsOk = (data.runs as unknown[]).every(raw => {
    const run = raw as Snapshot | null
    return !!run && typeof run.id === 'string' && !!run.result && Array.isArray(run.result.queue)
  })
  const handoffsOk = (data.handoffs as unknown[]).every(raw => {
    const handoff = raw as Handoff | null
    return !!handoff && typeof handoff.runId === 'string' && !!handoff.ticket && Array.isArray(handoff.ticket.queue)
  })
  return itemsOk && runsOk && handoffsOk
}

export function readState(): State | undefined {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null') as Record<string, unknown> | null
    if (!data || !Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return
    if (!['operator', 'reviewer', 'reader'].includes(String(data.role))) return
    if (data.version === 2) {
      // 结构完整才采用；任何残缺状态都回落到首次装载样例，避免渲染期白屏
      return isValidV2(data) ? (data as unknown as State) : undefined
    }
    return migrateV1(data)
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}

export function clearState() {
  try {
    localStorage.removeItem(key)
  } catch {
    // 忽略存储不可用的情况
  }
}

export { key as storageKey }

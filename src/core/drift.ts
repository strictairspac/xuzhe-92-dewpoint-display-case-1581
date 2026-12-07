import { evaluatePoints, gradeLabel, rankLabel } from '../domain/analysis'
import type { HandoffTicket, Item, Role, Snapshot, TicketEntry } from './types'

function toTicketEntry(entry: Snapshot['result']['queue'][number]): TicketEntry {
  return {
    rank: entry.rank,
    rankLabel: entry.rankLabel ?? rankLabel(entry.rank),
    pointId: entry.pointId,
    name: entry.name,
    group: entry.group,
    margin: entry.margin,
    marginText: entry.marginText,
    margin1: entry.margin1,
    grade: entry.grade,
    reserve: entry.reserve,
    round: entry.round,
    sampledAt: entry.sampledAt,
    calibrated: entry.calibrated,
    calibrationOffset: entry.calibrationOffset,
  }
}

/** 从演算快照构造签发时冻结的交接单凭证（余量与顺序不再随后续数据变化） */
export function ticketFromRun(run: Snapshot, note: string, at: string, role: Role): HandoffTicket {
  const reserve = typeof run.parameters.reserve === 'number' ? run.parameters.reserve : Number(run.parameters.reserve)
  return {
    version: 2,
    at,
    note,
    role,
    scenario: run.scenario,
    parameters: { ...run.parameters },
    reserve: Number.isFinite(reserve) ? reserve : 2,
    headline: run.result.headline,
    summary: run.result.summary,
    queue: run.result.queue.map(toTicketEntry),
  }
}

export type DriftRow = {
  pointId: string
  name: string
  changed: boolean
  riskChanged: boolean
  reasons: string[]
  frozenRank: number | null
  currentRank: number | null
  frozenRankLabel: string
  currentRankLabel: string | null
  frozenText: string
  currentText: string
  frozenGrade: TicketEntry['grade']
  currentGrade: TicketEntry['grade'] | null
}

export type DriftReport = {
  rows: DriftRow[]
  changedCount: number
  riskCount: number
  hasDrift: boolean
  headline: string
}

const severity: Record<TicketEntry['grade'], number> = { dew: 0, watch: 1, ok: 2, missing: 3 }

/**
 * 用签发时的参数重新计算当前余量，与冻结交接单逐点对比。
 * 后续补录（更新采样读数）或校准修正改变余量、顺序或判级时，
 * 生成给下一班看的变动提示。
 */
export function computeDrift(ticket: HandoffTicket, points: Item[]): DriftReport {
  const current = evaluatePoints(points, ticket.parameters, ticket.queue.map(entry => entry.pointId))
  const currentById = new Map(current.queue.map(entry => [entry.pointId, entry]))
  const rows: DriftRow[] = ticket.queue.map(frozen => {
    const now = currentById.get(frozen.pointId)
    const reasons: string[] = []
    let changed = false
    let riskChanged = false

    const currentText = now ? now.marginText : '记录已移除'
    const currentGrade = now ? now.grade : null

    if (!now) {
      changed = true
      riskChanged = true
      reasons.push('该表面的测点记录已从工作台移除，请下一班核对实物测点。')
      return {
        pointId: frozen.pointId, name: frozen.name, changed, riskChanged, reasons,
        frozenRank: frozen.rank, currentRank: null,
        frozenRankLabel: rankLabel(frozen.rank), currentRankLabel: null,
        frozenText: frozen.marginText, currentText,
        frozenGrade: frozen.grade, currentGrade,
      }
    }

    if (frozen.margin === null || now.margin === null) {
      if (frozen.margin !== now.margin) {
        changed = true
        reasons.push(`读数状态变化：签发时${frozen.marginText}，当前${now.marginText}。`)
      }
    } else if (Math.abs(frozen.margin - now.margin) >= 0.05) {
      changed = true
      reasons.push(`余量由签发时 ${frozen.marginText} 变为当前 ${now.marginText}。`)
    }

    if ((frozen.rank ?? -1) !== (now.rank ?? -1)) {
      changed = true
      reasons.push(`复测顺序由第 ${frozen.rank ?? '—'} 位变为第 ${now.rank ?? '—'} 位。`)
    }

    if (frozen.grade !== now.grade) {
      changed = true
      reasons.push(`判级由「${gradeLabel[frozen.grade]}」变为「${gradeLabel[now.grade]}」。`)
      // 风险升级：当前达到露点 / 进入待复测，或严重度上升
      if (severity[now.grade] < severity[frozen.grade]) riskChanged = true
    }

    // 跨过余量线即使显示值四舍五入相同，也算风险点变化
    if (frozen.margin !== null && now.margin !== null) {
      if (frozen.margin > 0 && frozen.margin >= ticket.reserve && now.margin < ticket.reserve) {
        riskChanged = true
        if (!reasons.some(text => text.includes('复测线'))) {
          reasons.push(`当前余量已低于复测余量线 ${ticket.reserve.toFixed(1)} ℃。`)
        }
      }
      if (frozen.margin > 0 && now.margin <= 0) {
        riskChanged = true
        reasons.push('当前余量不大于零，表面已达到露点。')
      }
    }

    return {
      pointId: frozen.pointId, name: frozen.name, changed, riskChanged, reasons,
      frozenRank: frozen.rank, currentRank: now.rank,
      frozenRankLabel: rankLabel(frozen.rank), currentRankLabel: rankLabel(now.rank),
      frozenText: frozen.marginText, currentText: now.marginText,
      frozenGrade: frozen.grade, currentGrade: now.grade,
    }
  })

  const changedRows = rows.filter(row => row.changed)
  const riskRows = rows.filter(row => row.riskChanged)
  const headline = riskRows.length
    ? `有 ${riskRows.length} 处风险点在签发后发生变化，下一班请优先复核`
    : changedRows.length
      ? `签发后有 ${changedRows.length} 处读数或顺序变动，风险判级未升级`
      : '签发后同一批读数与校准未改变余量和顺序'
  return { rows, changedCount: changedRows.length, riskCount: riskRows.length, hasDrift: changedRows.length > 0, headline }
}

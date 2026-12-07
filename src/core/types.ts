export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'danger' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string; rank?: number | null }
export type PlotBlock = { x: number; y: number; width: number; height: number; label?: string; tone?: Tone }
export type PlotPath = { points: [number, number][]; tone?: Tone; color?: string; filled?: boolean }
export type PlotLayout = { width: number; height: number; blocks?: PlotBlock[]; paths?: PlotPath[] }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack'; layout?: PlotLayout }

/** 测量轮次：闭馆后晚测 / 开馆前早测 */
export type Round = 'evening' | 'morning'

/** 一次表面/空气温湿采样读数；采样时间是判定“最新读数”的唯一依据 */
export type Reading = {
  id: string
  round: Round
  sampledAt: string
  values: Record<string, InputValue>
  note?: string
}

/** 测点的仪表校准修正（偏移量叠加到表面温度上） */
export type Calibration = {
  offset: number
  at: string
  note: string
}

/** 表面测温点：两座展柜共六处，每处含两轮（可更多）采样读数 */
export type Item = {
  id: string
  name: string
  group: string
  note: string
  readings: Reading[]
  calibration?: Calibration | null
}

export type Grade = 'dew' | 'watch' | 'ok' | 'missing'

/** 复测顺序队列中的一行：rank 从 1 开始，按余量升序；缺测时 rank 为 null */
export type QueueEntry = {
  rank: number | null
  /** 中文名次，如“第三” */
  rankLabel: string
  pointId: string
  name: string
  group: string
  margin: number | null
  marginText: string
  margin1: number | null
  dewPoint: number | null
  air: number | null
  rh: number | null
  surface: number | null
  rawSurface: number | null
  calibrationOffset: number
  calibrated: boolean
  reserve: number
  grade: Grade
  round: Round | null
  sampledAt: string | null
  readingId: string | null
}

export type Result = {
  headline: string
  summary: string
  metrics: Metric[]
  findings: Finding[]
  plot: Plot
  queue: QueueEntry[]
}
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'
export type Snapshot = {
  id: string
  at: string
  scenario: string
  parameters: Parameters
  /** 兼容演算对照页的输入名称列表（“名称 · 编号”） */
  inputs: string[]
  /** 本批参与校核的表面测点编号 */
  pointIds: string[]
  /** 同一批读数 + 参数 + 方案的指纹，用于重跑去重 */
  fingerprint: string
  result: Result
}

/** 签发时冻结的交接单队列条目 */
export type TicketEntry = {
  rank: number | null
  rankLabel: string
  pointId: string
  name: string
  group: string
  margin: number | null
  marginText: string
  margin1: number | null
  grade: Grade
  reserve: number
  round: Round | null
  sampledAt: string | null
  calibrated: boolean
  calibrationOffset: number
}

/** 已签发交接单的不可变凭证（保留签发时的余量与顺序） */
export type HandoffTicket = {
  version: 2
  at: string
  note: string
  role: Role
  scenario: string
  parameters: Parameters
  reserve: number
  headline: string
  summary: string
  queue: TicketEntry[]
}

export type Handoff = { runId: string; at: string; note: string; ticket: HandoffTicket }
export type State = { version: 2; items: Item[]; runs: Snapshot[]; handoffs: Handoff[]; role: Role }

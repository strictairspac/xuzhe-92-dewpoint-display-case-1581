import type { Item, Parameters, Result } from '../core/types'

const read = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : NaN
const temperature = (value: number) => `${value.toFixed(1)} ℃`
const signed = (value: number) => `${value > 0 ? '+' : ''}${temperature(value)}`

export function evaluate(items: Item[], parameters: Parameters): Result {
  const airDelta = read(parameters.airDelta)
  const rhDelta = read(parameters.rhDelta)
  const surfaceDelta = read(parameters.surfaceDelta)
  const reserve = read(parameters.reserve)
  const controlsValid = [airDelta, rhDelta, surfaceDelta, reserve].every(Number.isFinite) && reserve >= 0
  const rows = items.map(item => {
    const sensorRh = read(item.values.rh)
    const rh = Math.min(100, sensorRh + rhDelta)
    const air = read(item.values.air) + airDelta
    const surface = read(item.values.surface) + surfaceDelta
    if (!controlsValid || sensorRh <= 0 || sensorRh > 100 || !Number.isFinite(sensorRh) ||
        !Number.isFinite(air) || air < -20 || air > 50 || !Number.isFinite(surface) || rh <= 0) {
      return { item }
    }
    const gamma = Math.log(rh / 100) + 17.62 * air / (243.12 + air)
    const dewPoint = rh === 100 ? air : 243.12 * gamma / (17.62 - gamma)
    const margin = surface - dewPoint
    if (!Number.isFinite(margin)) return { item }
    return { item, air, rh, surface, dewPoint, margin }
  })
  const measured = rows.flatMap(row => row.margin === undefined ? [] : [row.margin])
  const wet = measured.filter(margin => margin <= 0).length
  const close = measured.filter(margin => margin > 0 && margin < reserve).length
  const missing = rows.length - measured.length
  const headline = wet ? '有表面达到露点' : close ? '部分测点需复测' : missing ? '测温记录待补全' : measured.length ? '所有测点余量充足' : '暂无测温点'
  return {
    headline,
    summary: `共核对 ${rows.length} 处表面，达到露点 ${wet} 处，余量不足 ${close} 处，无有效读数 ${missing} 处。`,
    metrics: [
      { label: '最低表温余量', value: measured.length ? signed(Math.min(...measured)) : '待采样', detail: '表面温度减去露点温度' },
      { label: '达到露点', value: `${wet} 处`, detail: '先记录并复测这些表面' },
      { label: '低于复测余量线', value: `${close} 处`, detail: controlsValid ? `正余量低于 ${temperature(reserve)}` : '复测线需校正' },
    ],
    findings: rows.map(({ item, air, rh, surface, dewPoint, margin }) => margin === undefined
      ? { id: item.id, title: item.name, detail: '核查空气温度、湿度、表温或设定值之后重新计算。', value: '读数无效', tone: 'neutral' }
      : {
        id: item.id, title: item.name,
        detail: `空气 ${temperature(air)}，湿度 ${rh.toFixed(1)}%，表面 ${temperature(surface)}，估算露点 ${temperature(dewPoint)}。`,
        value: `${signed(margin)} · ${margin <= 0 ? '达到露点' : margin < reserve ? '待复测' : '余量充足'}`,
        tone: margin < reserve || margin <= 0 ? 'warn' : 'good',
      }),
    plot: {
      title: '各测点表温减露点', unit: '℃', variant: 'bars',
      marks: rows.flatMap(row => row.margin === undefined ? [] : [{ label: row.item.name, value: row.margin, limit: reserve, group: row.item.group }]),
    },
  }
}

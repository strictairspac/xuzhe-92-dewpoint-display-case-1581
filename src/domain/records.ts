import type { Field, Item, Round } from '../core/types'

/** 单次读数录入字段：柜内空气温度、相对湿度、表面温度 */
export const fields: Field[] = [
  { key: 'air', label: '柜内空气温度', type: 'number', unit: '℃', min: 0, max: 40, step: 0.1 },
  { key: 'rh', label: '相对湿度', type: 'number', unit: '%', min: 0, max: 100, step: 0.1 },
  { key: 'surface', label: '表面温度', type: 'number', unit: '℃', min: -10, max: 50, step: 0.1 },
]

/** 测量轮次：闭馆后晚测先录，开馆前早测后补；判定一律以采样时间为准 */
export const rounds: { value: Round; label: string; short: string }[] = [
  { value: 'evening', label: '闭馆后晚测', short: '晚测' },
  { value: 'morning', label: '开馆前早测', short: '早测' },
]

export function roundLabel(round: Round | string | null | undefined): string {
  return rounds.find(item => item.value === round)?.label ?? '未分轮次'
}

export function roundShort(round: Round | string | null | undefined): string {
  return rounds.find(item => item.value === round)?.short ?? '轮次'
}

const EVENING_AT = '2026-12-06T21:30:00+08:00' // 闭馆后
const MORNING_AT = '2026-12-07T07:40:00+08:00' // 开馆前

/**
 * 两座展柜共六处表面，每处两次采样。
 * 读数数组按录入顺序排列（晚测先录、早测后补），
 * 校核时只按 sampledAt 取最新有效读数，与录入顺序无关。
 *
 * 开馆前早测 + 闭馆后稳定档（reserve=2，无微调）下的余量（Magnus）：
 *   A-3 北柜金属底框  +0.6℃ → 第 1 位
 *   B-1 南柜玻璃接缝  +1.3℃ → 第 2 位
 *   A-2 北柜上方玻璃  +2.0℃ → 第 3 位（签发锚点）
 *   A-1 北柜玻璃下角  +3.4℃ → 第 4 位
 *   B-3 南柜背板角    +4.6℃ → 第 5 位
 *   B-2 南柜木托板    +6.9℃ → 第 6 位
 * 对 A-2 施加 -2.1℃ 校准偏移后，余量变为 -0.1℃，升至第 1 位并达到露点。
 */
export function createSeedPoints(): Item[] {
  return [
    {
      id: 'A-1', name: '北柜玻璃下角', group: '北柜',
      note: '靠窗端，贴纸标出同一复测点。',
      readings: [
        { id: 'R-A-1-E', round: 'evening', sampledAt: EVENING_AT, values: { air: 22.0, rh: 56, surface: 16.5 }, note: '闭馆后稳定档巡检。' },
        { id: 'R-A-1-M', round: 'morning', sampledAt: MORNING_AT, values: { air: 22.0, rh: 56, surface: 16.2 }, note: '开馆前补测，玻璃下角仍偏凉。' },
      ],
      calibration: null,
    },
    {
      id: 'A-2', name: '北柜上方玻璃', group: '北柜',
      note: '上沿中央，避免探头接触框条。',
      readings: [
        { id: 'R-A-2-E', round: 'evening', sampledAt: EVENING_AT, values: { air: 22.0, rh: 56, surface: 15.3 }, note: '闭馆后晚测。' },
        { id: 'R-A-2-M', round: 'morning', sampledAt: MORNING_AT, values: { air: 22.0, rh: 56, surface: 14.82 }, note: '开馆前补测；签发时按此读数判定。' },
      ],
      calibration: null,
    },
    {
      id: 'A-3', name: '北柜金属底框', group: '北柜',
      note: '框边四分之一处，金属导热快。',
      readings: [
        { id: 'R-A-3-E', round: 'evening', sampledAt: EVENING_AT, values: { air: 22.0, rh: 56, surface: 13.9 }, note: '闭馆后晚测。' },
        { id: 'R-A-3-M', round: 'morning', sampledAt: MORNING_AT, values: { air: 22.0, rh: 56, surface: 13.4 }, note: '开馆前补测，全场最低余量。' },
      ],
      calibration: null,
    },
    {
      id: 'B-1', name: '南柜玻璃接缝', group: '南柜',
      note: '记录接缝内侧玻璃。',
      readings: [
        { id: 'R-B-1-E', round: 'evening', sampledAt: EVENING_AT, values: { air: 22.6, rh: 59, surface: 15.9 }, note: '闭馆后晚测。' },
        { id: 'R-B-1-M', round: 'morning', sampledAt: MORNING_AT, values: { air: 22.6, rh: 59, surface: 15.5 }, note: '开馆前补测。' },
      ],
      calibration: null,
    },
    {
      id: 'B-2', name: '南柜木托板', group: '南柜',
      note: '靠通风口的托面。',
      readings: [
        { id: 'R-B-2-E', round: 'evening', sampledAt: EVENING_AT, values: { air: 22.6, rh: 59, surface: 21.4 }, note: '闭馆后晚测。' },
        { id: 'R-B-2-M', round: 'morning', sampledAt: MORNING_AT, values: { air: 22.6, rh: 59, surface: 21.1 }, note: '开馆前补测，余量充足。' },
      ],
      calibration: null,
    },
    {
      id: 'B-3', name: '南柜背板角', group: '南柜',
      note: '南侧立面与底板接近处。',
      readings: [
        { id: 'R-B-3-E', round: 'evening', sampledAt: EVENING_AT, values: { air: 22.6, rh: 59, surface: 19.2 }, note: '闭馆后晚测。' },
        { id: 'R-B-3-M', round: 'morning', sampledAt: MORNING_AT, values: { air: 22.6, rh: 59, surface: 18.8 }, note: '开馆前补测。' },
      ],
      calibration: null,
    },
  ]
}

/** 兼容旧引用名 */
export const seedRecords: Item[] = createSeedPoints()

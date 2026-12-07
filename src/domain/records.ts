import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  { key: 'air', label: '柜内空气温度', type: 'number', unit: '℃', min: 0, max: 40, step: 0.1 },
  { key: 'rh', label: '相对湿度', type: 'number', unit: '%', min: 0, max: 100, step: 0.1 },
  { key: 'surface', label: '表面温度', type: 'number', unit: '℃', min: -10, max: 50, step: 0.1 },
]

export const seedRecords: Item[] = [
  { id: 'A-1', name: '北柜玻璃下角', group: '北柜', values: { air: 22, rh: 56, surface: 17.8 }, note: '靠窗端，贴纸标出同一复测点。' },
  { id: 'A-2', name: '北柜上方玻璃', group: '北柜', values: { air: 22, rh: 56, surface: 21.1 }, note: '上沿中央，避免探头接触框条。' },
  { id: 'A-3', name: '北柜金属底框', group: '北柜', values: { air: 22, rh: 56, surface: 17.4 }, note: '框边四分之一处。' },
  { id: 'B-1', name: '南柜玻璃接缝', group: '南柜', values: { air: 22.6, rh: 59, surface: 18.6 }, note: '记录接缝内侧玻璃。' },
  { id: 'B-2', name: '南柜木托板', group: '南柜', values: { air: 22.6, rh: 59, surface: 21.8 }, note: '靠通风口的托面。' },
  { id: 'B-3', name: '南柜背板角', group: '南柜', values: { air: 22.6, rh: 59, surface: 20.4 }, note: '南侧立面与底板接近处。' },
]

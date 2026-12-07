import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  { key: 'airDelta', label: '空气温度变化', type: 'number', min: -10, max: 10, step: 0.1, unit: '℃' },
  { key: 'rhDelta', label: '湿度变化', type: 'number', min: -100, max: 100, step: 0.1, unit: '百分点' },
  { key: 'surfaceDelta', label: '表面温度变化', type: 'number', min: -15, max: 15, step: 0.1, unit: '℃' },
  { key: 'reserve', label: '复测余量下限', type: 'number', min: 0, max: 10, step: 0.1, unit: '℃' },
]

export const scenarios: Scenario[] = [
  { name: '闭馆后稳定档', description: '沿用基础测点读数，以 2 ℃ 为复测余量线。', values: { airDelta: 0, rhDelta: 0, surfaceDelta: 0, reserve: 2 } },
  { name: '开柜换展档', description: '较暖湿的大厅空气进入柜中，表面温度滞后半度。', values: { airDelta: 1.5, rhDelta: 18, surfaceDelta: -0.5, reserve: 2.5 } },
  { name: '饱和空气档', description: '模拟达到饱和的空气，并核查凉表面和温度相同的表面。', values: { airDelta: 0, rhDelta: 45, surfaceDelta: 0.8, reserve: 1.5 } },
]

<script setup lang="ts">
import { computed } from 'vue'
import { evaluatePoints, gradeLabel, gradeTone } from '../domain/analysis'
import { scenarios } from '../domain/controls'
import { roundShort } from '../domain/records'
import { rowTime } from '../core/workspace'
import { useWorkspace } from '../store'
import type { Item } from '../core/types'

const props = defineProps<{ points: Item[]; editable: boolean }>()
defineEmits<{
  'open-readings': [point: Item]
  'edit-point': [point: Item]
  calibrate: [point: Item]
}>()

const app = useWorkspace()
const canCalibrate = computed(() => app.state.role !== 'reader')
const baseline = scenarios[0].values
const rows = computed(() => props.points.map(point => {
  const result = evaluatePoints([point], baseline)
  const entry = result.queue[0]
  const latest = [...point.readings]
    .filter(r => Number.isFinite(Date.parse(r.sampledAt)))
    .sort((a, b) => Date.parse(b.sampledAt) - Date.parse(a.sampledAt))[0]
  return { point, entry, latest }
}))
</script>

<template>
  <div v-if="!rows.length" class="empty">没有符合条件的测温点。请调整搜索或分组，或新增记录。</div>
  <div v-else class="table-scroll">
    <table aria-label="表面测温点与最新读数">
      <thead><tr>
        <th scope="col">表面测点</th>
        <th scope="col">分组</th>
        <th scope="col">最新采样（按采样时间）</th>
        <th scope="col">空气 ℃</th>
        <th scope="col">湿度 %</th>
        <th scope="col">表温 ℃</th>
        <th scope="col">基线余量</th>
        <th scope="col">操作</th>
      </tr></thead>
      <tbody>
        <tr v-for="row in rows" :key="row.point.id" :data-testid="'surface-row'" :data-point-id="row.point.id">
          <th scope="row">
            {{ row.point.name }}
            <small class="row-id">{{ row.point.id }}</small>
          </th>
          <td>{{ row.point.group }}</td>
          <td>
            <template v-if="row.latest">
              {{ roundShort(row.latest.round) }} · {{ rowTime(row.latest.sampledAt) }}
              <span v-if="row.point.calibration" class="calib-flag">已校准</span>
            </template>
            <span v-else class="muted">无读数</span>
          </td>
          <td>{{ row.latest?.values.air ?? '—' }}</td>
          <td>{{ row.latest?.values.rh ?? '—' }}</td>
          <td>{{ row.latest?.values.surface ?? '—' }}</td>
          <td>
            <span v-if="row.entry && row.entry.margin !== null" class="margin-cell" :data-grade="row.entry.grade">
              <strong>{{ row.entry.marginText }}</strong>
              <StatusPill :tone="gradeTone[row.entry.grade]">{{ gradeLabel[row.entry.grade] }}</StatusPill>
            </span>
            <StatusPill v-else tone="neutral">缺测</StatusPill>
          </td>
          <td>
            <div class="row-actions">
              <AppButton class="small-button" type="button" :data-testid="'open-readings-' + row.point.id"
                @click="$emit('open-readings', row.point)">读数/补录</AppButton>
              <AppButton class="small-button" type="button" :data-testid="'calibrate-row-' + row.point.id"
                :disabled="!canCalibrate" @click="$emit('calibrate', row.point)">校准</AppButton>
              <AppButton v-if="editable" class="small-button" type="button" :aria-label="'编辑 ' + row.point.name"
                @click="$emit('edit-point', row.point)">编辑</AppButton>
            </div>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

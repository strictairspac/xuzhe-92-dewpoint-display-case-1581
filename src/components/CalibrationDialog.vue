<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { dewPoint, signed } from '../domain/analysis'
import { latestReading } from '../domain/readings'
import { closeCalibration, dialogs } from '../core/dialogs'
import { useWorkspace, workspace } from '../store'

const app = useWorkspace()
const offset = ref<number>(0)
const correctedSurface = ref<number | ''>('')
const note = ref('')
const error = ref('')

const point = computed(() => app.state.items.find(item => item.id === dialogs.calibrationPointId) ?? null)
const latest = computed(() => (point.value ? latestReading(point.value) : undefined))
const rawSurface = computed(() => Number(latest.value?.values.surface ?? 0))
const air = computed(() => Number(latest.value?.values.air ?? 22))
const rh = computed(() => Number(latest.value?.values.rh ?? 55))
const predictedMargin = computed(() => {
  if (correctedSurface.value === '' || !Number.isFinite(Number(correctedSurface.value))) return null
  return Number(correctedSurface.value) - dewPoint(air.value, rh.value)
})
const reader = computed(() => app.state.role === 'reader')

watch(() => dialogs.calibrationPointId, () => {
  if (!dialogs.calibrationPointId) return
  const target = app.state.items.find(item => item.id === dialogs.calibrationPointId)
  const reading = target ? latestReading(target) : undefined
  const raw = Number(reading?.values.surface ?? 0)
  const currentOffset = target?.calibration?.offset ?? 0
  offset.value = Math.round(currentOffset * 100) / 100
  correctedSurface.value = Math.round((raw + currentOffset) * 100) / 100
  note.value = target?.calibration?.note ?? ''
  error.value = ''
}, { immediate: true })

function onOffsetInput(event: Event) {
  const value = Number((event.target as HTMLInputElement).value)
  offset.value = value
  if (Number.isFinite(value)) correctedSurface.value = Math.round((rawSurface.value + value) * 100) / 100
}

function onCorrectedInput(event: Event) {
  const raw = (event.target as HTMLInputElement).value
  correctedSurface.value = raw === '' ? '' : Number(raw)
  if (correctedSurface.value !== '' && Number.isFinite(correctedSurface.value)) {
    offset.value = Math.round((correctedSurface.value - rawSurface.value) * 100) / 100
  }
}

function save() {
  if (!point.value) return
  if (correctedSurface.value === '' || !Number.isFinite(Number(correctedSurface.value))) {
    error.value = '请填写校准后的表面温度或校准偏移。'
    return
  }
  const message = workspace.calibrate(point.value.id, offset.value, note.value)
  if (message) {
    error.value = message
    return
  }
  closeCalibration()
}

function clearCalibration() {
  if (!point.value) return
  const message = workspace.clearCalibration(point.value.id)
  if (message) {
    error.value = message
    return
  }
  closeCalibration()
}
</script>

<template>
  <div v-if="point" class="edit-layer" data-testid="calibration-dialog-layer" @keydown.esc="closeCalibration">
    <section class="edit-sheet calibration-sheet" role="dialog" aria-modal="true" aria-labelledby="calibration-heading">
      <div class="editor-title">
        <h2 id="calibration-heading">校准修正 · {{ point.name }}</h2>
        <AppButton type="button" @click="closeCalibration">关闭</AppButton>
      </div>
      <p class="calibration-context">
        测点编号 {{ point.id }} · {{ point.group }}；最新有效读数采样于 {{ latest?.sampledAt ?? '—' }}，
        原始表温 <strong>{{ rawSurface.toFixed(1) }} ℃</strong>，柜内空气 {{ air.toFixed(1) }} ℃ / 湿度 {{ rh.toFixed(1) }}%。
      </p>
      <div v-if="point.calibration" class="calibration-current" data-testid="calibration-current">
        当前校准：偏移 {{ point.calibration.offset > 0 ? '+' : '' }}{{ point.calibration.offset.toFixed(2) }} ℃
        （{{ point.calibration.note }}）
      </div>
      <form class="form-grid" novalidate @submit.prevent="save">
        <div class="form-grid compact">
          <label class="field"><span>校准偏移 <small>℃（叠加到表温）</small></span>
            <input data-testid="calibration-offset" type="number" step="0.1" min="-20" max="20" :value="offset" :disabled="reader" @input="onOffsetInput" />
          </label>
          <label class="field"><span>校准后表面温度 <small>℃</small></span>
            <input data-testid="calibration-surface" type="number" step="0.1" min="-10" max="50" :value="correctedSurface" :disabled="reader" @input="onCorrectedInput" />
          </label>
        </div>
        <p class="calibration-preview" data-testid="calibration-preview">
          按当前温湿估算，修正后该点余量约为
          <strong :data-margin="predictedMargin ?? ''">{{ predictedMargin === null ? '—' : signed(predictedMargin) }}</strong>
        </p>
        <label class="field"><span>校准说明</span>
          <textarea v-model="note" rows="2" :disabled="reader" placeholder="例如：标准温度计比对，探头偏慢 2.1 ℃。" /></label>
        <p v-if="error" class="feedback" role="alert">{{ error }}</p>
        <p v-if="reader" class="feedback">访客身份不能执行校准，请切换到录入员或复核员。</p>
        <div class="actions action-row">
          <AppButton primary type="submit" data-testid="calibration-save" :disabled="reader">保存校准修正</AppButton>
          <AppButton v-if="point.calibration" type="button" data-testid="calibration-clear" :disabled="reader" @click="clearCalibration">清除校准</AppButton>
        </div>
      </form>
    </section>
  </div>
</template>

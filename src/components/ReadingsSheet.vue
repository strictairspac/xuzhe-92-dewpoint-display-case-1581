<script setup lang="ts">
import { computed, ref } from 'vue'
import { fields, roundLabel, rounds } from '../domain/records'
import { isoToLocalInput, nowLocalInput, readingIsValid } from '../domain/readings'
import { rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import FieldInput from './FieldInput.vue'
import type { Item, Reading, Round } from '../core/types'

const props = defineProps<{ point: Item }>()
const emit = defineEmits<{ close: [] }>()
const app = useWorkspace()

const sortedReadings = computed(() => [...props.point.readings].sort((a, b) => Date.parse(b.sampledAt) - Date.parse(a.sampledAt) || a.id.localeCompare(b.id)))
const editingId = ref('')
const confirmDeleteId = ref('')
const error = ref('')
const form = ref<Reading>(blankReading())

function blankReading(): Reading {
  return {
    id: '',
    round: 'morning',
    sampledAt: new Date().toISOString(),
    values: { air: 22, rh: 55, surface: 20 },
    note: '',
  }
}

/** datetime-local 需要本地时区格式，表单内部统一用该格式，保存时转 ISO */
const localTime = ref(nowLocalInput())

function startAdd() {
  editingId.value = ''
  error.value = ''
  confirmDeleteId.value = ''
  form.value = { id: '', round: 'morning', sampledAt: new Date().toISOString(), values: { air: 22, rh: 55, surface: 20 }, note: '' }
  localTime.value = nowLocalInput()
}

function startEdit(reading: Reading) {
  editingId.value = reading.id
  error.value = ''
  confirmDeleteId.value = ''
  form.value = { ...reading, values: { ...reading.values }, note: reading.note ?? '' }
  localTime.value = isoToLocalInput(reading.sampledAt)
}

function submit() {
  const sampledAt = new Date(localTime.value).toISOString()
  const reading: Reading = { ...form.value, sampledAt }
  const message = workspace.saveReading(props.point.id, reading)
  if (message) {
    error.value = message
    return
  }
  startAdd()
}

function remove(readingId: string) {
  const message = workspace.deleteReading(props.point.id, readingId)
  if (message) error.value = message
  else {
    confirmDeleteId.value = ''
    if (editingId.value === readingId) startAdd()
  }
}

function onRoundChange(event: Event) {
  form.value.round = (event.target as HTMLSelectElement).value as Round
}

const editable = computed(() => app.state.role === 'operator')
</script>

<template>
  <div class="edit-layer" @keydown.esc="$emit('close')">
    <section class="edit-sheet readings-sheet" role="dialog" aria-modal="true" :aria-labelledby="'readings-heading-' + point.id">
      <div class="editor-title">
        <h2 :id="'readings-heading-' + point.id">读数与补录 · {{ point.name }}</h2>
        <AppButton type="button" @click="emit('close')">关闭</AppButton>
      </div>
      <p class="sheet-sub">{{ point.id }} · {{ point.group }} · 共 {{ point.readings.length }} 次采样；校核只取采样时间最新的有效读数。</p>

      <ul class="reading-list" data-testid="reading-list">
        <li v-for="reading in sortedReadings" :key="reading.id" class="reading-row" :data-testid="'reading-row'" :data-reading-id="reading.id">
          <div class="reading-main">
            <div class="reading-meta">
              <StatusPill :tone="reading.round === 'morning' ? 'good' : 'neutral'">{{ roundLabel(reading.round) }}</StatusPill>
              <time :datetime="reading.sampledAt">{{ rowTime(reading.sampledAt) }}</time>
              <StatusPill :tone="readingIsValid(reading) ? 'good' : 'warn'">{{ readingIsValid(reading) ? '有效' : '无效' }}</StatusPill>
            </div>
            <p class="reading-values">
              空气 {{ reading.values.air }} ℃ · 湿度 {{ reading.values.rh }}% · 表温 {{ reading.values.surface }} ℃
            </p>
            <p v-if="reading.note" class="reading-note">{{ reading.note }}</p>
          </div>
          <div v-if="editable" class="reading-ops">
            <AppButton class="small-button" type="button" :data-testid="'edit-reading-' + reading.id" @click="startEdit(reading)">编辑</AppButton>
            <AppButton v-if="confirmDeleteId !== reading.id" class="small-button" type="button" @click="confirmDeleteId = reading.id">删除</AppButton>
            <AppButton v-else class="small-button danger-button" type="button" @click="remove(reading.id)">确认删除</AppButton>
          </div>
        </li>
        <li v-if="!sortedReadings.length" class="empty">该表面还没有读数，请在下方补录。</li>
      </ul>

      <form v-if="editable" class="reading-form" data-testid="reading-form" novalidate @submit.prevent="submit">
        <h3>{{ editingId ? '编辑读数' : '补录读数' }}</h3>
        <div class="form-grid compact">
          <label class="field"><span>测量轮次</span>
            <select :value="form.round" @change="onRoundChange">
              <option v-for="item in rounds" :key="item.value" :value="item.value">{{ item.label }}</option>
            </select>
          </label>
          <label class="field"><span>采样时间</span>
            <input v-model="localTime" type="datetime-local" step="60" data-testid="reading-sampled-at" />
          </label>
        </div>
        <div class="form-grid compact">
          <FieldInput v-for="field in fields" :key="field.key" :field="field"
            :value="form.values[field.key] ?? ''"
            @change="form.values[field.key] = $event" />
        </div>
        <label class="field"><span>读数备注</span><textarea v-model="form.note" rows="2" placeholder="例如：开馆前补测，探头已贴紧玻璃。" /></label>
        <p v-if="error" class="feedback" role="alert">{{ error }}</p>
        <div class="actions action-row">
          <AppButton primary type="submit" data-testid="save-reading">{{ editingId ? '更新读数' : '保存补录' }}</AppButton>
          <AppButton v-if="editingId" type="button" @click="startAdd">取消编辑</AppButton>
        </div>
      </form>
      <p v-if="!editable" class="feedback">复核员与访客仅可查看读数；补录或修改采样请切换到录入员。</p>
    </section>
  </div>
</template>

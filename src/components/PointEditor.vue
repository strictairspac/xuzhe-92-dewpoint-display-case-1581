<script setup lang="ts">
import { ref } from 'vue'
import { fields, rounds } from '../domain/records'
import { nowLocalInput } from '../domain/readings'
import { useWorkspace, workspace } from '../store'
import FieldInput from './FieldInput.vue'
import type { Item, Round } from '../core/types'

const props = defineProps<{ point: Item | null }>()
const emit = defineEmits<{ close: [] }>()
const app = useWorkspace()

const isNew = !props.point?.id
const name = ref(props.point?.name ?? '')
const group = ref(props.point?.group ?? '')
const note = ref(props.point?.note ?? '')
const error = ref('')

// 新建测点时附带第一条读数
const round = ref<Round>('evening')
const sampledAtLocal = ref(nowLocalInput())
const values = ref<Record<string, number | string>>({ air: 22, rh: 55, surface: 20 })

function onRoundChange(event: Event) {
  round.value = (event.target as HTMLSelectElement).value as Round
}

function submit() {
  const message = workspace.savePoint({
    id: props.point?.id,
    name: name.value,
    group: group.value,
    note: note.value,
    initialReading: isNew
      ? {
          round: round.value,
          sampledAt: new Date(sampledAtLocal.value).toISOString(),
          values: { ...values.value },
        }
      : undefined,
  })
  if (message) {
    error.value = message
    return
  }
  emit('close')
}

function remove() {
  if (!props.point) return
  const message = workspace.removePoint(props.point.id)
  if (message) error.value = message
  else emit('close')
}

const editable = app.state.role === 'operator'
</script>

<template>
  <div class="edit-layer" @keydown.esc="$emit('close')">
    <section class="edit-sheet" role="dialog" aria-modal="true" aria-labelledby="point-editor-heading">
      <div class="editor-title">
        <h2 id="point-editor-heading">{{ isNew ? '新增测温点' : '编辑测温点' }}</h2>
        <AppButton type="button" @click="emit('close')">关闭</AppButton>
      </div>
      <form class="form-grid" novalidate @submit.prevent="submit">
        <label class="field"><span>记录名称</span><input v-model="name" placeholder="例如：北柜上方玻璃" /></label>
        <label class="field"><span>记录分组</span><input v-model="group" placeholder="北柜 / 南柜" list="group-options" />
          <datalist id="group-options"><option value="北柜" /><option value="南柜" /></datalist>
        </label>
        <label class="field"><span>备注</span><textarea v-model="note" rows="2" /></label>

        <fieldset v-if="isNew" class="initial-reading">
          <legend>第一条采样读数</legend>
          <div class="form-grid compact">
            <label class="field"><span>测量轮次</span>
              <select :value="round" @change="onRoundChange">
                <option v-for="item in rounds" :key="item.value" :value="item.value">{{ item.label }}</option>
              </select>
            </label>
            <label class="field"><span>采样时间</span><input v-model="sampledAtLocal" type="datetime-local" step="60" /></label>
          </div>
          <div class="form-grid compact">
            <FieldInput v-for="field in fields" :key="field.key" :field="field"
              :value="values[field.key] ?? ''" @change="values[field.key] = $event" />
          </div>
        </fieldset>

        <p v-if="error" class="feedback" role="alert">{{ error }}</p>
        <p v-if="!editable" class="feedback">当前身份仅可查看原始记录。</p>
        <div class="actions action-row">
          <AppButton v-if="editable" primary type="submit" data-testid="save-point">保存记录</AppButton>
          <AppButton v-if="!isNew && editable" type="button" class="danger-button" data-testid="delete-point"
            @click="remove">删除测点</AppButton>
        </div>
      </form>
    </section>
  </div>
</template>

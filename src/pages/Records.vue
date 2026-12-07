<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { groupNames, matchingRecords } from '../core/records'
import { useWorkspace } from '../store'
import SectionHead from '../components/SectionHead.vue'
import RecordTable from '../components/RecordTable.vue'
import ReadingsSheet from '../components/ReadingsSheet.vue'
import PointEditor from '../components/PointEditor.vue'
import { openCalibration } from '../core/dialogs'
import type { Item } from '../core/types'

const app = useWorkspace()
const query = ref('')
const group = ref('')
const editingPoint = ref<Item | null>(null)
const creating = ref(false)
const readingsPointId = ref('')
const editable = computed(() => app.state.role === 'operator')
const visible = computed(() => matchingRecords(app.state.items, query.value, group.value))
const readingsPoint = computed(() => app.state.items.find(item => item.id === readingsPointId.value) ?? null)

function openReadings(point: Item) {
  readingsPointId.value = point.id
}
function calibratePoint(point: Item) {
  openCalibration(point.id)
}
function editPoint(point: Item) {
  editingPoint.value = point
}
function createPoint() {
  editingPoint.value = null
  creating.value = true
}
function closePointEditor() {
  creating.value = false
  editingPoint.value = null
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[1]" hint="维护两座展柜六处表面的两轮采样；校核按采样时间取最新有效读数。">
      <AppButton v-if="editable" primary data-testid="create-point" @click="createPoint">新增记录</AppButton>
    </SectionHead>
    <section class="panel">
      <div class="filters">
        <label class="field"><span>搜索记录</span><input v-model="query" type="search" placeholder="名称、编号、分组、备注或读数" /></label>
        <label class="field"><span>分组</span><select v-model="group"><option value="">全部分组</option>
          <option v-for="name in groupNames(app.state.items)" :key="name">{{ name }}</option></select>
        </label>
        <small>{{ visible.length }} / {{ app.state.items.length }} 处表面</small>
      </div>
      <RecordTable :points="visible" :editable="editable"
        @open-readings="openReadings"
        @edit-point="editPoint"
        @calibrate="calibratePoint" />
    </section>
    <ReadingsSheet v-if="readingsPoint" :point="readingsPoint" @close="readingsPointId = ''" />
    <PointEditor v-if="creating || editingPoint" :point="editingPoint" @close="closePointEditor" />
  </main>
</template>

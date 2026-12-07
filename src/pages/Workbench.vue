<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { controls, scenarios } from '../domain/controls'
import { evaluatePoints } from '../domain/analysis'
import { useWorkspace, workspace } from '../store'
import FieldInput from '../components/FieldInput.vue'
import ResultPanel from '../components/ResultPanel.vue'
import ScenarioPicker from '../components/ScenarioPicker.vue'
import SectionHead from '../components/SectionHead.vue'
import QueueBoard from '../components/QueueBoard.vue'

const app = useWorkspace()
const scenarioIndex = ref(0)
const values = ref({ ...scenarios[0].values })
const excluded = ref<string[]>([])
const error = ref('')
const notice = ref('')
const activeRunId = ref('')

function selectedIds() {
  return app.state.items.filter(item => !excluded.value.includes(item.id)).map(item => item.id)
}

/** 工作台实时队列：随方案参数、选样、补录与校准即时变化 */
const liveResult = computed(() => evaluatePoints(app.state.items, values.value, selectedIds()))
const queue = computed(() => liveResult.value.queue)
const run = computed(() => app.state.runs.find(row => row.id === activeRunId.value) ?? app.state.runs[0])

function choose(index: number) {
  scenarioIndex.value = index
  values.value = { ...scenarios[index].values }
  error.value = ''
  notice.value = ''
}
function toggle(id: string) {
  excluded.value = excluded.value.includes(id) ? excluded.value.filter(value => value !== id) : [...excluded.value, id]
}
function submit() {
  error.value = ''
  notice.value = ''
  const outcome = workspace.run(values.value, scenarios[scenarioIndex.value].name, selectedIds())
  if (!outcome.ok) {
    error.value = outcome.error
    return
  }
  activeRunId.value = outcome.run.id
  notice.value = outcome.reused
    ? '同一批读数与参数已有校核结论，已复用原结论，未重复增加演算记录。'
    : '校核结论已保存；切换复核员后可在「复测班次交接」签发交接单。'
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[2]" hint="选择方案与表面测点，按余量从低到高排出下一班复测顺序并保存校核结论。" />
    <div class="work-grid">
      <form class="panel" novalidate @submit.prevent="submit">
        <h2>演算方案</h2><ScenarioPicker :active="scenarioIndex" @choose="choose" />
        <div class="form-grid compact">
          <FieldInput v-for="field in controls" :key="field.key" :field="field" :value="values[field.key] ?? ''"
            @change="values[field.key] = $event" />
        </div>
        <fieldset class="checklist" data-testid="point-checklist"><legend>输入表面（每处取最新有效读数）</legend>
          <label v-for="item in app.state.items" :key="item.id">
            <input type="checkbox" :value="item.id" :checked="!excluded.includes(item.id)" @change="toggle(item.id)" />
            {{ item.name }}<small class="check-id">{{ item.id }}</small>
          </label>
        </fieldset>
        <div class="actions">
          <AppButton primary type="submit" data-testid="run-check" :disabled="app.state.role === 'reader'">{{ meta.action }}</AppButton>
          <RouterLink v-if="app.state.runs.length >= 2" class="app-link" to="/compare">{{ meta.modules[4] }}</RouterLink>
          <RouterLink class="app-link" to="/handoff">转到{{ meta.modules[3] }}</RouterLink>
        </div>
        <p v-if="error" class="feedback" role="alert">{{ error }}</p>
        <p v-if="notice" class="feedback ok" role="status" data-testid="run-notice">{{ notice }}</p>
        <p v-if="app.state.role === 'reader'" class="feedback">访客身份仅可查看已有结论，不能运行校核。</p>
      </form>
      <div class="result-stack">
        <QueueBoard :entries="queue" />
        <ResultPanel v-if="run" :result="run.result" />
        <section v-else class="panel"><h2>等待演算</h2><p>{{ meta.method }} 点击「{{ meta.action }}」保存第一份结论。</p></section>
      </div>
    </div>
  </main>
</template>

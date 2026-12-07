<script setup lang="ts">
import { computed, ref } from 'vue'
import { computeDrift } from '../core/drift'
import { exportHandoff } from '../core/exports'
import { meta, rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import ResultPanel from '../components/ResultPanel.vue'
import SectionHead from '../components/SectionHead.vue'
import HandoffTicketCard from '../components/HandoffTicketCard.vue'

const app = useWorkspace()
const selected = ref('')
const note = ref('')
const error = ref('')
const signNotice = ref('')
const run = computed(() => app.state.runs.find(row => row.id === selected.value) ?? app.state.runs[0])
const signed = computed(() => app.state.handoffs.find(item => item.runId === run.value?.id))
const signDrift = computed(() => (signed.value ? computeDrift(signed.value.ticket, app.state.items) : undefined))

function choose(id: string) {
  selected.value = id
  note.value = ''
  error.value = ''
  signNotice.value = ''
}
function sign() {
  if (!run.value) return
  error.value = ''
  signNotice.value = ''
  const message = workspace.sign(run.value.id, note.value)
  if (message) {
    error.value = message
    return
  }
  note.value = ''
  signNotice.value = '交接单已签发：签发时的余量与复测顺序已冻结，后续变动会在下方交接单中提示下一班。'
}
function exportSelected() {
  if (run.value && signed.value) exportHandoff(run.value, signed.value, signDrift.value)
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[3]" hint="复核演算结论并签发交接单；已签发凭证保留当时的余量与顺序，后续风险变化对下一班可见。" />

    <div v-if="run" class="work-grid">
      <div class="result-stack">
        <section class="panel"><h2>演算历史</h2><div class="run-list" data-testid="run-history">
          <button v-for="row in app.state.runs" :key="row.id" type="button" class="run-choice" :aria-pressed="run.id === row.id"
            :data-testid="'run-choice'" :data-run-id="row.id" @click="choose(row.id)">
            <strong>{{ row.scenario }}</strong>
            <small>{{ rowTime(row.at) }} · {{ row.pointIds.length || row.inputs.length }} 处表面
              <StatusPill v-if="app.state.handoffs.some(h => h.runId === row.id)" tone="good">已签发</StatusPill>
            </small>
          </button>
        </div></section>
        <section class="panel" data-testid="sign-panel">
          <div class="actions"><h2>交接凭证</h2><StatusPill :tone="signed ? 'good' : 'neutral'">{{ signed ? '已签发' : '待签发' }}</StatusPill></div>
          <p v-if="signed" class="signed-note">
            {{ signed.note }}<br /><small>{{ rowTime(signed.at) }} · 凭证内已冻结 {{ signed.ticket.queue.length }} 处表面的余量与顺序</small>
          </p>
          <label v-else class="field"><span>交接说明</span>
            <textarea v-model="note" rows="3" data-testid="handoff-note" :disabled="app.state.role !== 'reviewer'" placeholder="例如：开馆前按余量顺序复测，北柜上方玻璃重点核查。" />
          </label>
          <div class="actions action-row">
            <AppButton v-if="!signed" primary data-testid="sign-handoff" :disabled="app.state.role !== 'reviewer'" @click="sign">{{ meta.handoff }}</AppButton>
            <AppButton data-testid="export-selected" :disabled="!signed || app.state.role === 'reader'" @click="exportSelected">导出凭证</AppButton>
          </div>
          <p v-if="error" class="feedback" role="alert">{{ error }}</p>
          <p v-if="signNotice" class="feedback ok" role="status" data-testid="sign-notice">{{ signNotice }}</p>
          <p v-if="!signed && app.state.role !== 'reviewer'" class="feedback">请切换到复核员后签发。</p>
        </section>
      </div>
      <ResultPanel :result="run.result" />
    </div>
    <section v-else class="empty">暂无演算结果。<RouterLink class="app-link" to="/workbench">前往{{ meta.modules[2] }}</RouterLink></section>

    <section class="handoff-archive" aria-labelledby="archive-title">
      <div class="archive-head">
        <h2 id="archive-title">已签发交接单（{{ app.state.handoffs.length }}）</h2>
        <p>每张交接单保留签发时的余量和顺序；签发后的补录或校准修正会在单据上标出当前风险变化。</p>
      </div>
      <HandoffTicketCard v-for="handoff in app.state.handoffs" :key="handoff.runId" :handoff="handoff" />
      <div v-if="!app.state.handoffs.length" class="empty" data-testid="no-handoffs">还没有签发交接单。先在「{{ meta.modules[2] }}」运行校核，再切换复核员签发。</div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { computeDrift } from '../core/drift'
import { exportHandoff } from '../core/exports'
import { rowTime, roles } from '../core/workspace'
import { gradeLabel, gradeTone } from '../domain/analysis'
import { useWorkspace } from '../store'
import type { Handoff } from '../core/types'

const props = defineProps<{ handoff: Handoff }>()
const app = useWorkspace()

const run = computed(() => app.state.runs.find(item => item.id === props.handoff.runId))
const drift = computed(() => computeDrift(props.handoff.ticket, app.state.items))
const riskRows = computed(() => drift.value.rows.filter(row => row.riskChanged))
const changedRows = computed(() => drift.value.rows.filter(row => row.changed && !row.riskChanged))
const issuerLabel = computed(() => roles.find(role => role.value === props.handoff.ticket.role)?.label ?? '复核员')
const reader = computed(() => app.state.role === 'reader')

function onExport() {
  if (!run.value) return
  exportHandoff(run.value, props.handoff, drift.value)
}
</script>

<template>
  <section class="panel ticket-card" data-testid="handoff-ticket" :data-run-id="handoff.runId" :data-ticket-at="handoff.at">
    <header class="ticket-head">
      <div>
        <h2>复测交接单 <small class="ticket-id">凭证 {{ handoff.runId.slice(0, 8) }}</small></h2>
        <p class="ticket-meta">
          {{ handoff.ticket.scenario }} · 签发时间 {{ rowTime(handoff.at) }} · 签发身份 {{ issuerLabel }}
        </p>
      </div>
      <StatusPill tone="good">已签发 · 余量与顺序已冻结</StatusPill>
    </header>
    <p class="ticket-note" data-testid="ticket-note">交接说明：{{ handoff.note }}</p>

    <div
      v-if="drift.riskCount"
      class="drift-alert"
      data-testid="handoff-drift"
      :data-risk-count="drift.riskCount"
      role="alert"
    >
      <strong>{{ drift.headline }}</strong>
      <ul>
        <li v-for="row in riskRows" :key="row.pointId" :data-testid="'drift-risk-' + row.pointId">
          <strong>{{ row.name }}</strong>：<template v-for="(reason, index) in row.reasons" :key="index">{{ reason }} </template>
          <span class="drift-values">签发 {{ row.frozenText }}（{{ row.frozenRankLabel ?? '第' + row.frozenRank + '位' }}） → 当前 {{ row.currentText }}（{{ row.currentRankLabel ?? '第' + (row.currentRank ?? '—') + '位' }}）</span>
        </li>
      </ul>
      <p class="drift-hint">签发单保留签发时的余量和顺序；以上为后续补录或校准修正后的最新风险，下一班应先按当前顺序复测。</p>
    </div>
    <div
      v-else-if="drift.changedCount"
      class="drift-note"
      data-testid="handoff-drift"
      :data-changed-count="drift.changedCount"
    >
      <strong>{{ drift.headline }}</strong>
      <ul>
        <li v-for="row in changedRows" :key="row.pointId">
          <strong>{{ row.name }}</strong>：<template v-for="(reason, index) in row.reasons" :key="index">{{ reason }} </template>
        </li>
      </ul>
    </div>
    <div v-else class="drift-ok" data-testid="handoff-drift">
      {{ drift.headline }}。交接单内容仍与当前读数一致。
    </div>

    <div class="table-scroll ticket-table-scroll">
      <table class="ticket-queue" data-testid="ticket-queue" aria-label="签发时冻结的复测顺序">
        <thead><tr>
          <th scope="col">签发顺序</th>
          <th scope="col">表面测点</th>
          <th scope="col">分组</th>
          <th scope="col">签发余量</th>
          <th scope="col">签发判级</th>
          <th scope="col">采样时间</th>
        </tr></thead>
        <tbody>
          <tr v-for="entry in handoff.ticket.queue" :key="entry.pointId"
            data-testid="ticket-queue-row" :data-point-id="entry.pointId" :data-rank="entry.rank ?? ''"
            :data-margin="entry.margin ?? ''">
            <th scope="row" class="ticket-rank">第{{ entry.rank ?? '—' }}位<small class="rank-word">{{ entry.rankLabel }}</small></th>
            <td>{{ entry.name }}<small class="row-id">{{ entry.pointId }}</small></td>
            <td>{{ entry.group }}</td>
            <td><strong class="ticket-margin">{{ entry.marginText }}</strong></td>
            <td><StatusPill :tone="gradeTone[entry.grade]">{{ gradeLabel[entry.grade] }}</StatusPill></td>
            <td>{{ entry.sampledAt ? rowTime(entry.sampledAt) : '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="actions action-row">
      <AppButton primary type="button" data-testid="export-ticket" :disabled="!run || reader" @click="onExport">导出交接单 JSON</AppButton>
      <RouterLink class="app-link" to="/workbench">前往工作台查看当前顺序</RouterLink>
    </div>
    <p v-if="!run" class="feedback">对应的演算快照已不存在，仍可查看本凭证内冻结的顺序。</p>
  </section>
</template>

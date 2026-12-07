<script setup lang="ts">
import { computed } from 'vue'
import { gradeLabel, gradeTone } from '../domain/analysis'
import { roundShort } from '../domain/records'
import { rowTime } from '../core/workspace'
import { openCalibration } from '../core/dialogs'
import { useWorkspace } from '../store'
import type { QueueEntry } from '../core/types'

const props = defineProps<{ entries: QueueEntry[] }>()
const app = useWorkspace()
const ranked = computed(() => props.entries.filter(entry => entry.rank !== null))
const missing = computed(() => props.entries.filter(entry => entry.rank === null))
const reader = computed(() => app.state.role === 'reader')

function sampledText(entry: QueueEntry): string {
  if (!entry.sampledAt) return '无采样时间'
  return `${roundShort(entry.round)} · ${rowTime(entry.sampledAt)}`
}
</script>

<template>
  <section class="panel queue-board" data-testid="queue-board" aria-labelledby="queue-board-title">
    <div class="actions queue-head">
      <h2 id="queue-board-title">下一班复测顺序</h2>
      <StatusPill tone="warn">按余量从低到高</StatusPill>
    </div>
    <p class="queue-rule" data-testid="queue-rule">
      每个表面按<strong>采样时间最新的有效读数</strong>判断，先录晚测、后补早测不影响顺序；余量不大于 0 为达到露点，正余量低于复测线为待复测。
    </p>
    <ol class="queue-list">
      <li
        v-for="entry in ranked"
        :key="entry.pointId"
        class="queue-row"
        :data-testid="'queue-row'"
        :data-point-id="entry.pointId"
        :data-rank="entry.rank"
        :data-grade="entry.grade"
        :data-sampled-at="entry.sampledAt ?? ''"
      >
        <span class="queue-rank" :data-grade="entry.grade" :aria-label="`复测顺序${entry.rankLabel}`" :title="`复测顺序${entry.rankLabel}`">
          <strong data-testid="queue-rank-number">{{ entry.rank }}</strong>
          <small data-testid="queue-rank-label">{{ entry.rankLabel }}</small>
        </span>
        <div class="queue-point">
          <h3>{{ entry.name }} <span class="queue-id">{{ entry.pointId }}</span></h3>
          <p>
            {{ entry.group }} · {{ sampledText(entry) }}
            <template v-if="entry.calibrated"> · 校准 {{ entry.calibrationOffset > 0 ? '+' : '' }}{{ entry.calibrationOffset.toFixed(1) }}℃</template>
          </p>
        </div>
        <div class="queue-margin" :data-testid="'queue-margin'" :data-margin="entry.margin ?? ''">
          <strong class="queue-margin-value" :data-tone="entry.grade">{{ entry.marginText }}</strong>
          <StatusPill :tone="gradeTone[entry.grade]">{{ gradeLabel[entry.grade] }}</StatusPill>
        </div>
        <AppButton
          class="small-button queue-calibrate"
          data-testid="calibrate-button"
          :data-point-id="entry.pointId"
          :disabled="reader"
          :aria-label="`校准修正 ${entry.name}`"
          @click="openCalibration(entry.pointId)"
        >校准</AppButton>
      </li>
    </ol>
    <div v-if="missing.length" class="queue-missing" data-testid="queue-missing">
      <h3>缺测表面（单独列出，先补读数再排序）</h3>
      <ul>
        <li v-for="entry in missing" :key="entry.pointId">{{ entry.name }}（{{ entry.group }}）：{{ entry.marginText }}</li>
      </ul>
    </div>
    <p v-if="!ranked.length && !missing.length" class="empty">当前没有可排序的表面，请先在「测温点记录」中录入读数。</p>
  </section>
</template>

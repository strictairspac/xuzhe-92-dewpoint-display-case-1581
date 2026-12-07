<script setup lang="ts">
import { computed } from 'vue'
import { meta } from '../core/workspace'
import { evaluatePoints } from '../domain/analysis'
import { scenarios } from '../domain/controls'
import { useWorkspace, workspace } from '../store'
import PlotPanel from '../components/PlotPanel.vue'

const app = useWorkspace()
const current = computed(() => evaluatePoints(app.state.items, scenarios[0].values))
const readingCount = computed(() => app.state.items.reduce((sum, item) => sum + item.readings.length, 0))
function resetDemo() {
  if (window.confirm('将清空当前浏览器中的读数补录、演算与交接单，恢复初始六处表面样例。是否继续？')) {
    workspace.resetDemo()
  }
}
</script>

<template>
  <main>
    <section class="hero">
      <div class="hero-copy">
        <span class="hero-kicker">{{ meta.direction }}</span>
        <h1>{{ meta.title.split('·').at(-1) }}</h1><p>{{ meta.intro }}</p>
        <div class="actions"><RouterLink class="app-link" to="/workbench">{{ meta.modules[2] }} →</RouterLink><RouterLink to="/records">{{ meta.modules[1] }}</RouterLink></div>
      </div>
      <div class="hero-figure"><PlotPanel :plot="current.plot" /></div>
    </section>
    <div class="overview-grid">
      <section class="panel"><h2>今日工作</h2><p>{{ meta.scenario }}</p><ol class="inline-list"><li v-for="step in meta.playbook.slice(0, 3)" :key="step">{{ step }}</li></ol></section>
      <section class="panel"><h2>工作区进度</h2>
        <p>{{ app.state.items.length }} 处表面 · {{ readingCount }} 条采样读数 · {{ app.state.runs.length }} 份校核结论 · {{ app.state.handoffs.length }} 份已签发交接凭证</p>
        <div class="actions">
          <RouterLink class="app-link" to="/handoff">查看{{ meta.modules[3] }}</RouterLink>
          <AppButton class="small-button" type="button" data-testid="reset-demo" @click="resetDemo">重置演示样例</AppButton>
        </div>
      </section>
    </div>
  </main>
</template>

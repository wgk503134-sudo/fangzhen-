<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck } from '@element-plus/icons-vue';
import { useDemoStore } from '@/stores/demo';
import { SCORE_MODULES } from '@/data/scoreItems';

const demo = useDemoStore();

const items = computed(
  () => SCORE_MODULES.find((m) => m.id === 'digital-twin')?.items ?? [],
);
</script>

<template>
  <div class="score-panel">
    <div class="section-title">数字孪生评分项</div>
    <div
      v-for="item in items"
      :key="item.id"
      class="score-row"
      :class="{ done: demo.completedIds.includes(item.id) }"
    >
      <span>{{ item.title }} ({{ item.points }}分)</span>
      <el-icon v-if="demo.completedIds.includes(item.id)" color="#66bb6a"><CircleCheck /></el-icon>
    </div>
  </div>
</template>

<style scoped lang="scss">
.score-panel {
  padding: 12px;
  border-bottom: 1px solid var(--border-color);
}

.section-title {
  font-weight: 600;
  font-size: 13px;
  color: #e8f4ff;
  margin-bottom: 8px;
}

.score-row {
  display: flex;
  justify-content: space-between;
  padding: 6px 0;
  font-size: 11px;
  color: var(--text-muted);

  &.done {
    color: #66bb6a;
  }
}
</style>

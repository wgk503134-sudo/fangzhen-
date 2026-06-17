<script setup lang="ts">
import { computed } from 'vue';
import { CircleCheck } from '@element-plus/icons-vue';
import { useDemoStore } from '@/stores/demo';
import { SCORE_MODULES } from '@/data/scoreItems';

const demo = useDemoStore();

const scoreItems = computed(
  () => SCORE_MODULES.find((m) => m.id === 'three-editor')?.items ?? [],
);
</script>

<template>
  <div class="score-panel">
    <div class="section">
      <div class="section-title">3D 评分验收项</div>
      <div
        v-for="item in scoreItems"
        :key="item.id"
        class="score-row"
        :class="{ done: demo.completedIds.includes(item.id) }"
      >
        <span>{{ item.title }} ({{ item.points }}分)</span>
        <el-icon v-if="demo.completedIds.includes(item.id)" color="#66bb6a"><CircleCheck /></el-icon>
      </div>
    </div>

    <div class="section">
      <div class="section-title">操作日志</div>
      <div v-for="log in demo.logs.filter((l) => l.module.includes('3D')).slice(0, 16)" :key="log.id" class="log-row">
        <span class="t">{{ new Date(log.timestamp).toLocaleTimeString('zh-CN') }}</span>
        {{ log.action }}：{{ log.message }}
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.score-panel {
  padding: 10px 12px;
  font-size: 12px;
  height: 100%;
  overflow-y: auto;
}

.section {
  margin-bottom: 14px;
  padding-bottom: 12px;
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
  color: var(--text-muted);

  &.done {
    color: #66bb6a;
  }
}

.list-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 5px 8px;
  margin-bottom: 4px;
  border-radius: 4px;
  cursor: pointer;

  &.active {
    background: rgba(79, 195, 247, 0.12);
  }

  &.small {
    font-size: 11px;
    color: #8ba3c7;
    cursor: default;
  }
}

.name {
  color: #4fc3f7;
}

.log-row {
  padding: 3px 0;
  line-height: 1.4;
  color: #8ba3c7;
  font-size: 11px;

  .t {
    color: var(--text-muted);
    margin-right: 6px;
  }
}
</style>

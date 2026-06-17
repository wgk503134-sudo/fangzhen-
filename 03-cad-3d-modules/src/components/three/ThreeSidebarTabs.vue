<script setup lang="ts">
import { ref } from 'vue';
import ThreeScorePanel from '@/components/three/ThreeScorePanel.vue';
import ThreeObjectDetailPanel from '@/components/three/ThreeObjectDetailPanel.vue';
import ThreeConnectionPanel from '@/components/three/ThreeConnectionPanel.vue';
import ThreeFilePanel from '@/components/three/ThreeFilePanel.vue';
import ThreeTrainingVerifyPanel from '@/components/three/ThreeTrainingVerifyPanel.vue';
import ThreeExportVerifyPanel from '@/components/three/ThreeExportVerifyPanel.vue';

const activeTab = ref('object');
</script>

<template>
  <div class="sidebar-tabs">
    <el-tabs v-model="activeTab" class="side-tabs">
      <el-tab-pane label="对象连线" name="object">
        <ThreeObjectDetailPanel />
      </el-tab-pane>
      <el-tab-pane label="规则配置" name="rules">
        <ThreeConnectionPanel />
      </el-tab-pane>
      <el-tab-pane label="导出核验" name="export">
        <ThreeTrainingVerifyPanel />
        <ThreeFilePanel />
        <ThreeExportVerifyPanel compact />
      </el-tab-pane>
      <el-tab-pane label="验收日志" name="score">
        <ThreeScorePanel />
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<style scoped lang="scss">
.sidebar-tabs {
  height: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.side-tabs {
  height: 100%;
  display: flex;
  flex-direction: column;

  :deep(.el-tabs__header) {
    margin: 0;
    padding: 0 8px;
    background: rgba(0, 0, 0, 0.15);
    border-bottom: 1px solid var(--border-color);
  }

  :deep(.el-tabs__nav-wrap::after) {
    display: none;
  }

  :deep(.el-tabs__item) {
    height: 36px;
    padding: 0 10px;
    font-size: 12px;
    color: var(--text-muted);

    &.is-active {
      color: #4fc3f7;
    }
  }

  :deep(.el-tabs__content) {
    flex: 1;
    overflow-y: auto;
    min-height: 0;
  }

  :deep(.el-tab-pane) {
    height: 100%;
  }
}
</style>

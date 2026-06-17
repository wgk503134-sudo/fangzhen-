<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';

const route = useRoute();

const title = computed(() => (route.meta.title as string) ?? '模块');
const phase = computed(() => route.meta.phase ?? 2);
</script>

<template>
  <div class="placeholder">
    <div class="panel">
      <el-result icon="info" :title="title" :sub-title="`阶段 ${phase} 开发中，当前为占位页面`">
        <template #extra>
          <el-tag type="info">Phase 1 骨架已完成</el-tag>
        </template>
      </el-result>
    </div>
  </div>
</template>

<style scoped lang="scss">
.placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 480px;
}

.panel {
  width: 100%;
  max-width: 560px;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: 10px;
  padding: 32px;
}
</style>

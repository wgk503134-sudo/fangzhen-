<script setup lang="ts">
import { useCadStore } from '@/stores/cad';
import { formatBytes } from '@/utils/threeExport';

const cad = useCadStore();
</script>

<template>
  <div class="file-panel">
    <div class="section-title">导出记录</div>
    <div v-for="f in cad.exportedFiles" :key="f.id" class="file-row">
      <div class="fname">{{ f.fileName }}</div>
      <div class="meta">{{ f.detail }}</div>
      <div class="size">{{ formatBytes(f.fileSizeBytes) }}</div>
    </div>
    <el-empty v-if="!cad.exportedFiles.length" description="暂无导出" :image-size="36" />
  </div>
</template>

<style scoped lang="scss">
.file-panel {
  padding: 8px 12px;
  font-size: 11px;
}

.section-title {
  font-weight: 600;
  color: #e8f4ff;
  margin-bottom: 8px;
}

.file-row {
  padding: 6px 0;
  border-bottom: 1px dashed var(--border-color);
}

.fname {
  color: #4fc3f7;
  font-size: 11px;
}

.meta {
  color: var(--text-muted);
  font-size: 10px;
  margin-top: 2px;
}

.size {
  color: #8ba3c7;
  font-size: 10px;
}
</style>

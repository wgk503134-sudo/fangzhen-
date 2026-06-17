<script setup lang="ts">
import { formatBytes } from '@/utils/threeExport';
import { useThreeDemoStore } from '@/stores/threeDemo';

const three = useThreeDemoStore();
</script>

<template>
  <div class="file-panel">
    <div class="section">
      <div class="section-title">文件导出记录</div>
      <div v-for="f in three.exportedFiles" :key="f.id" class="file-row">
        <div class="fname">{{ f.fileName }}</div>
        <div class="fdetail">{{ f.fileType }} · {{ formatBytes(f.fileSizeBytes) }}</div>
        <div class="fdetail">{{ f.detail }}</div>
      </div>
      <el-empty v-if="!three.exportedFiles.length" description="暂无导出" :image-size="36" />
    </div>

    <div class="section">
      <div class="section-title">压缩记录</div>
      <div v-for="c in three.compressionResults" :key="c.id" class="file-row">
        <div class="fname">{{ c.compressedFileName }}</div>
        <div class="fdetail">
          压缩比 {{ c.ratioPercent }}%（{{ formatBytes(c.originalSizeBytes) }} →
          {{ formatBytes(c.compressedSizeBytes) }}）
        </div>
        <div class="fdetail">{{ c.qualityChecks.join('、') }}</div>
      </div>
      <el-empty v-if="!three.compressionResults.length" description="暂无压缩" :image-size="36" />
    </div>

    <div class="section">
      <div class="section-title">上传验证记录</div>
      <div v-for="u in three.uploadValidationResults" :key="u.id" class="file-row">
        <div class="fname">{{ u.fileName }}</div>
        <div class="fdetail">
          完整性 {{ u.completenessPercent }}%
          · {{ u.trainingLoadOk ? '实训加载通过' : '实训加载未通过' }}
          · {{ u.loadTimeMs }}ms
        </div>
        <div class="fdetail">{{ u.message }}</div>
      </div>
      <el-empty v-if="!three.uploadValidationResults.length" description="暂无上传验证" :image-size="36" />
    </div>

    <div v-if="three.sceneValidated" class="validation-ok">
      场景完整性验证：通过 · 加载 {{ three.lastLoadTimeMs }}ms
    </div>
  </div>
</template>

<style scoped lang="scss">
.file-panel {
  padding: 12px;
  font-size: 12px;
}

.section {
  margin-bottom: 12px;
}

.section-title {
  font-weight: 600;
  font-size: 12px;
  color: #e8f4ff;
  margin-bottom: 6px;
}

.file-row {
  padding: 6px 8px;
  margin-bottom: 6px;
  background: rgba(0, 0, 0, 0.2);
  border-radius: 6px;
}

.fname {
  color: #4fc3f7;
  font-weight: 600;
  font-size: 11px;
}

.fdetail {
  color: var(--text-muted);
  font-size: 10px;
  margin-top: 2px;
}

.validation-ok {
  padding: 8px;
  border-radius: 6px;
  background: rgba(102, 187, 106, 0.12);
  color: #66bb6a;
  font-size: 11px;
}
</style>

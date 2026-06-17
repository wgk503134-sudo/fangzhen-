<script setup lang="ts">
import { useThreeDemoStore } from '@/stores/threeDemo';

defineProps<{ compact?: boolean }>();

const three = useThreeDemoStore();

function fmtTime(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('zh-CN');
}
</script>

<template>
  <div class="verify-panel" :class="{ compact }">
    <div v-if="!compact" class="section-title">导出文件核验表</div>
    <div v-else class="section-title">核验指标</div>
    <p v-if="!compact" class="glb-note">
      导出 GLB 后可用页头「GLB 预览」在浏览器中打开 glb-viewer 加载查看
    </p>
    <el-table :data="three.exportVerifyRows" size="small" stripe border>
      <el-table-column prop="item" label="核验项" width="110" />
      <el-table-column label="状态" width="72">
        <template #default="{ row }">
          <el-tag :type="row.generated ? 'success' : 'info'" size="small">
            {{ row.generated ? '已生成' : '未生成' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="fileName" label="文件名" min-width="160" show-overflow-tooltip />
      <el-table-column label="生成时间" width="150">
        <template #default="{ row }">{{ fmtTime(row.generatedAt) }}</template>
      </el-table-column>
      <el-table-column prop="fileSize" label="体积/指标" width="100" />
      <el-table-column prop="extra" label="备注" min-width="120" show-overflow-tooltip />
      <el-table-column label="达标" width="64">
        <template #default="{ row }">
          <el-tag v-if="row.generated" :type="row.statusOk ? 'success' : 'warning'" size="small">
            {{ row.statusOk ? '是' : '否' }}
          </el-tag>
          <span v-else>—</span>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<style scoped lang="scss">
.verify-panel {
  padding: 12px;
  font-size: 12px;
}

.section-title {
  font-weight: 600;
  font-size: 13px;
  color: #e8f4ff;
  margin-bottom: 6px;
}

.glb-note {
  margin: 0 0 10px;
  font-size: 11px;
  color: #ffa726;
  line-height: 1.4;
}

.verify-panel.compact {
  padding-top: 0;

  :deep(.el-table) {
    font-size: 11px;
  }
}
</style>

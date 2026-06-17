<script setup lang="ts">
import { useCadStore } from '@/stores/cad';

defineProps<{ compact?: boolean }>();

const cad = useCadStore();

function fmtTime(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('zh-CN');
}
</script>

<template>
  <div class="verify-panel" :class="{ compact }">
    <div class="section-title">{{ compact ? '核验指标' : '导出文件核验表' }}</div>
    <p v-if="!compact" class="note">
      导出 PDF/SVG 后可在本地打开核验；cad-drawing.json 用于二次编辑（对标 3D scene.json）。
    </p>
    <el-table :data="cad.exportVerifyRows" size="small" stripe border>
      <el-table-column prop="item" label="核验项" width="110" />
      <el-table-column label="状态" width="72">
        <template #default="{ row }">
          <el-tag :type="row.generated ? 'success' : 'info'" size="small">
            {{ row.generated ? '已生成' : '未生成' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="fileName" label="文件名" min-width="140" show-overflow-tooltip />
      <el-table-column label="生成时间" width="140">
        <template #default="{ row }">{{ fmtTime(row.generatedAt) }}</template>
      </el-table-column>
      <el-table-column prop="fileSize" label="体积/指标" width="96" />
      <el-table-column prop="extra" label="备注" min-width="100" show-overflow-tooltip />
      <el-table-column label="达标" width="56">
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

.note {
  margin: 0 0 10px;
  font-size: 11px;
  color: #ffa726;
  line-height: 1.4;
}

.verify-panel.compact {
  padding-top: 0;
}
</style>

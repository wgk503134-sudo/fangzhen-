<script setup lang="ts">
import { useDigitalTwinStore } from '@/stores/digitalTwin';

const twin = useDigitalTwinStore();

const categoryLabel: Record<string, string> = {
  'wall-bind': '上墙',
  keyboard: '键盘',
  layout: '分屏',
  roam: '漫游',
  preset: '预置点',
  cruise: '巡航',
  track: '轨迹',
  alarm: '报警',
  'alarm-search': '检索',
  sync: '同步',
};
</script>

<template>
  <div class="evidence-panel">
    <div class="section-title">孪生证据 ({{ twin.evidenceRecords.length }})</div>
    <div v-for="ev in twin.evidenceRecords.slice(0, 8)" :key="ev.id" class="ev-row">
      <el-tag size="small" effect="plain">{{ categoryLabel[ev.category] ?? ev.category }}</el-tag>
      <span class="ev-summary">{{ ev.summary }}</span>
      <span class="ev-time">{{ new Date(ev.timestamp).toLocaleTimeString('zh-CN') }}</span>
    </div>
    <div class="section-title log-title">操作日志</div>
    <div v-for="log in twin.twinLogs" :key="log.id" class="log-row">
      {{ log.action }}：{{ log.message }}
    </div>
  </div>
</template>

<style scoped lang="scss">
.evidence-panel {
  padding: 12px;
  font-size: 11px;
  max-height: 280px;
  overflow-y: auto;
}

.section-title {
  font-weight: 600;
  font-size: 12px;
  color: #e8f4ff;
  margin-bottom: 8px;
}

.log-title {
  margin-top: 12px;
}

.ev-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  padding: 4px 0;
  border-bottom: 1px dashed rgba(255, 255, 255, 0.06);
}

.ev-summary {
  flex: 1;
  color: #8ba3c7;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ev-time {
  color: var(--text-muted);
  font-size: 10px;
}

.log-row {
  padding: 3px 0;
  color: #8ba3c7;
  line-height: 1.4;
}
</style>

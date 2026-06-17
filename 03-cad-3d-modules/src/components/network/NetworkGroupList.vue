<script setup lang="ts">
import { useNetworkStore } from '@/stores/network';

const net = useNetworkStore();

function select(id: string) {
  net.selectGroup(id);
}

function statusType(s: string) {
  if (s === 'online') return 'success';
  if (s === 'busy') return 'warning';
  return 'info';
}
</script>

<template>
  <div class="group-list">
    <div class="list-title">6 组设备分组</div>
    <div class="list-hint">点击分组查看 IP / 状态 / 占用用户</div>

    <div
      v-for="g in net.groups"
      :key="g.id"
      class="group-card"
      :class="{ active: net.selectedGroupId === g.id }"
      :style="{ borderLeftColor: g.color }"
      @click="select(g.id)"
    >
      <div class="group-head">
        <span class="group-name">{{ g.name }}</span>
        <el-tag size="small" effect="plain">逻辑隔离 · 组 {{ g.groupIndex }}</el-tag>
      </div>
      <div class="group-sub">{{ g.subnet }}</div>

      <div v-if="net.selectedGroupId === g.id" class="device-detail">
        <div v-for="d in g.devices" :key="d.id" class="device-row">
          <div class="dev-name">{{ d.name }}</div>
          <div class="dev-meta">
            <span>{{ d.ip }}</span>
            <el-tag :type="statusType(d.status)" size="small">{{ d.status }}</el-tag>
          </div>
          <div class="dev-user">
            占用：{{ d.occupiedUser ?? '空闲' }}
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.group-list {
  height: 100%;
  overflow-y: auto;
  padding: 12px;
}

.list-title {
  font-size: 14px;
  font-weight: 600;
  color: #e8f4ff;
}

.list-hint {
  font-size: 11px;
  color: var(--text-muted);
  margin: 4px 0 12px;
}

.group-card {
  padding: 10px 12px;
  margin-bottom: 8px;
  border: 1px solid var(--border-color);
  border-left-width: 3px;
  border-radius: 6px;
  background: var(--bg-panel);
  cursor: pointer;
  transition: background 0.2s;

  &.active {
    background: rgba(79, 195, 247, 0.08);
    border-color: rgba(79, 195, 247, 0.4);
  }
}

.group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.group-name {
  font-size: 13px;
  font-weight: 600;
}

.group-sub {
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 4px;
}

.device-detail {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px dashed var(--border-color);
}

.device-row {
  padding: 6px 0;
  font-size: 11px;
}

.dev-name {
  font-weight: 600;
  color: #4fc3f7;
}

.dev-meta {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-top: 2px;
  color: var(--text-muted);
}

.dev-user {
  margin-top: 2px;
  color: #8ba3c7;
}
</style>

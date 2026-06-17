<script setup lang="ts">
import { useDigitalTwinStore } from '@/stores/digitalTwin';
import { ALARM_TYPE_LABEL } from '@/data/twinAlarms';

const twin = useDigitalTwinStore();
</script>

<template>
  <div class="alarm-panel">
    <div class="section-title">报警记录</div>
    <el-button size="small" type="danger" @click="twin.triggerMotionAlarm()">触发移动侦测</el-button>

    <div class="filters">
      <el-select v-model="twin.alarmFilters.type" size="small" @change="twin.applyAlarmFilters({ type: twin.alarmFilters.type })">
        <el-option label="全部类型" value="all" />
        <el-option v-for="(label, key) in ALARM_TYPE_LABEL" :key="key" :label="label" :value="key" />
      </el-select>
      <el-select v-model="twin.alarmFilters.timeRange" size="small" @change="twin.applyAlarmFilters({ timeRange: twin.alarmFilters.timeRange })">
        <el-option label="全部时间" value="all" />
        <el-option label="近1小时" value="1h" />
        <el-option label="近24小时" value="24h" />
      </el-select>
      <el-select v-model="twin.alarmFilters.deviceId" size="small" @change="twin.applyAlarmFilters({ deviceId: twin.alarmFilters.deviceId })">
        <el-option label="全部设备" value="all" />
        <el-option v-for="c in twin.cameras" :key="c.id" :label="c.name" :value="c.id" />
      </el-select>
    </div>

    <div class="alarm-list">
      <div
        v-for="a in twin.filteredAlarms"
        :key="a.id"
        class="alarm-row"
        :class="{ active: a.active }"
      >
        <div class="alarm-head">
          <el-tag :type="a.active ? 'danger' : 'info'" size="small">{{ ALARM_TYPE_LABEL[a.type] }}</el-tag>
          <span class="alarm-cam">{{ a.cameraName }}</span>
        </div>
        <div class="alarm-msg">{{ a.message }}</div>
        <div class="alarm-meta">
          上墙 W{{ (a.wallCellId ?? 0) + 1 }} · 响应 {{ a.responseMs }}ms
        </div>
        <el-button v-if="a.active" size="small" type="warning" plain @click="twin.clearAlarm(a.id)">
          解除报警
        </el-button>
      </div>
      <el-empty v-if="!twin.filteredAlarms.length" description="暂无报警" :image-size="40" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.alarm-panel {
  padding: 12px;
  font-size: 12px;
}

.section-title {
  font-weight: 600;
  font-size: 13px;
  color: #e8f4ff;
  margin-bottom: 10px;
}

.filters {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 10px 0;
}

.alarm-list {
  max-height: 220px;
  overflow-y: auto;
}

.alarm-row {
  padding: 8px;
  margin-bottom: 8px;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.2);

  &.active {
    border-color: rgba(239, 83, 80, 0.6);
    background: rgba(239, 83, 80, 0.08);
  }
}

.alarm-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.alarm-cam {
  font-weight: 600;
  color: #4fc3f7;
}

.alarm-msg {
  color: #8ba3c7;
  font-size: 11px;
}

.alarm-meta {
  font-size: 10px;
  color: var(--text-muted);
  margin: 4px 0 6px;
}
</style>

<script setup lang="ts">
import { useDigitalTwinStore } from '@/stores/digitalTwin';

const twin = useDigitalTwinStore();

function bindToSelectedWall() {
  if (twin.selectedCameraId == null || twin.selectedWallCellId == null) return;
  twin.bindCameraToCell(twin.selectedWallCellId, twin.selectedCameraId);
}

function statusType(s: string) {
  if (s === 'online') return 'success';
  if (s === 'alarm') return 'danger';
  return 'info';
}
</script>

<template>
  <div class="camera-list">
    <div class="section-title">摄像机列表</div>
    <div
      v-for="cam in twin.cameras"
      :key="cam.id"
      class="cam-row"
      :class="{ active: twin.selectedCameraId === cam.id }"
      @click="twin.selectCamera(cam.id)"
    >
      <div class="cam-dot" :style="{ background: cam.previewColor }" />
      <div class="cam-info">
        <div class="cam-name">{{ cam.name }}</div>
        <div class="cam-sub">{{ cam.location }} · {{ cam.ip }}</div>
      </div>
      <el-tag :type="statusType(cam.status)" size="small">{{ cam.status }}</el-tag>
    </div>
    <el-button size="small" type="primary" style="width: 100%; margin-top: 10px" @click="bindToSelectedWall">
      上墙到选中窗口
    </el-button>
  </div>
</template>

<style scoped lang="scss">
.camera-list {
  padding: 12px;
  font-size: 12px;
}

.section-title {
  font-weight: 600;
  font-size: 13px;
  color: #e8f4ff;
  margin-bottom: 10px;
}

.cam-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  margin-bottom: 6px;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  cursor: pointer;

  &.active {
    border-color: #4fc3f7;
    background: rgba(79, 195, 247, 0.08);
  }
}

.cam-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.cam-info {
  flex: 1;
  min-width: 0;
}

.cam-name {
  font-weight: 600;
  color: #e8f4ff;
}

.cam-sub {
  font-size: 10px;
  color: var(--text-muted);
  margin-top: 2px;
}
</style>

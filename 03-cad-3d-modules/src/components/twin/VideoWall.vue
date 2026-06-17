<script setup lang="ts">
import { computed } from 'vue';
import { useDigitalTwinStore } from '@/stores/digitalTwin';
import { WALL_COLS } from '@/data/twinDevices';

const twin = useDigitalTwinStore();

const activeCellSet = computed(() => {
  if (twin.wallLayout === 'split-1') return new Set([0]);
  if (twin.wallLayout === 'split-2') return new Set([0, 1]);
  if (twin.wallLayout === 'split-6') return new Set([0, 1, 2, 3, 4, 5]);
  return new Set(twin.wallCells.map((c) => c.id));
});

function cameraName(id: string | null) {
  if (!id) return '';
  return twin.cameras.find((c) => c.id === id)?.name ?? id;
}

function cameraType(id: string | null) {
  if (!id) return '';
  return twin.cameras.find((c) => c.id === id)?.type ?? '';
}

function cellClass(cell: { id: number; alarmActive: boolean; cameraId: string | null }) {
  return {
    selected: twin.selectedWallCellId === cell.id,
    alarm: cell.alarmActive,
    active: activeCellSet.value.has(cell.id),
    empty: !cell.cameraId,
  };
}
</script>

<template>
  <div class="video-wall">
    <div class="wall-head">
      <span class="wall-title">虚拟电视墙 4×3</span>
      <el-tag size="small" effect="dark">{{ twin.wallLayout }}</el-tag>
      <el-tag v-if="twin.syncLatency" size="small" type="success">同步 {{ twin.syncLatency }}ms</el-tag>
    </div>
    <div class="wall-grid" :style="{ gridTemplateColumns: `repeat(${WALL_COLS}, 1fr)` }">
      <div
        v-for="cell in twin.wallCells"
        :key="cell.id"
        class="wall-cell"
        :class="cellClass(cell)"
        @click="twin.selectWallCell(cell.id)"
      >
        <template v-if="cell.cameraId">
          <div class="cell-preview" :class="{ alarm: cell.alarmActive }">
            <div class="scan-line" />
            <span class="live">LIVE</span>
          </div>
          <div class="cell-meta">
            <div class="cell-name">{{ cameraName(cell.cameraId) }}</div>
            <div class="cell-sub">{{ cameraType(cell.cameraId) }} · {{ cell.syncLatencyMs || twin.syncLatency }}ms</div>
          </div>
        </template>
        <template v-else>
          <div class="cell-empty">窗口 {{ cell.id + 1 }}</div>
        </template>
        <div v-if="cell.alarmActive" class="alarm-badge">报警</div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.video-wall {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: #040810;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  overflow: hidden;
}

.wall-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  background: rgba(21, 101, 192, 0.15);
  border-bottom: 1px solid var(--border-color);
}

.wall-title {
  font-size: 14px;
  font-weight: 600;
  color: #e8f4ff;
}

.wall-grid {
  flex: 1;
  display: grid;
  grid-template-rows: repeat(3, 1fr);
  gap: 4px;
  padding: 6px;
  min-height: 360px;
}

.wall-cell {
  position: relative;
  border: 2px solid #1a3050;
  border-radius: 4px;
  background: #0a1420;
  cursor: pointer;
  overflow: hidden;
  transition: border-color 0.2s, box-shadow 0.2s;

  &.selected {
    border-color: #4fc3f7;
    box-shadow: 0 0 12px rgba(79, 195, 247, 0.35);
  }

  &.alarm {
    border-color: #ef5350;
    box-shadow: 0 0 16px rgba(239, 83, 80, 0.5);
    animation: pulse 1.2s infinite;
  }

  &.active:not(.empty) {
    border-color: #66bb6a;
  }
}

@keyframes pulse {
  50% {
    box-shadow: 0 0 20px rgba(239, 83, 80, 0.8);
  }
}

.cell-preview {
  height: calc(100% - 36px);
  background: linear-gradient(135deg, #0d2137, #1a3050);
  position: relative;

  &.alarm {
    background: linear-gradient(135deg, #4a1010, #7f1d1d);
  }
}

.scan-line {
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(
    0deg,
    transparent,
    transparent 2px,
    rgba(79, 195, 247, 0.03) 2px,
    rgba(79, 195, 247, 0.03) 4px
  );
}

.live {
  position: absolute;
  top: 6px;
  right: 6px;
  font-size: 9px;
  color: #ef5350;
  font-weight: 700;
}

.cell-meta {
  padding: 4px 8px;
  background: rgba(0, 0, 0, 0.6);
  font-size: 10px;
}

.cell-name {
  color: #4fc3f7;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cell-sub {
  color: var(--text-muted);
  margin-top: 2px;
}

.cell-empty {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #334155;
  font-size: 12px;
}

.alarm-badge {
  position: absolute;
  top: 4px;
  left: 4px;
  background: #ef5350;
  color: #fff;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 3px;
  font-weight: 700;
}
</style>

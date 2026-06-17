<script setup lang="ts">
import { useDigitalTwinStore } from '@/stores/digitalTwin';

const twin = useDigitalTwinStore();
</script>

<template>
  <div class="track-panel">
    <div class="section-title">轨迹录制 / 回放</div>
    <div v-if="twin.activeTrackRecording" class="recording">
      ● 录制中 — {{ twin.activeTrackRecording.cameraId }}
    </div>
    <div v-if="twin.replayState.active" class="replay">
      回放步骤 {{ twin.replayState.currentStep }}/{{ twin.replayState.totalSteps }}：{{ twin.replayState.stepLabel }}
    </div>
    <div class="btn-row">
      <el-button size="small" type="danger" @click="twin.startTrackRecord">开始录制</el-button>
      <el-button size="small" @click="twin.stopTrackRecord">保存轨迹</el-button>
    </div>
    <div v-for="t in twin.trackRecords" :key="t.id" class="track-row">
      <span>{{ t.name }} ({{ t.points.length }}点)</span>
      <el-button size="small" text type="success" @click="twin.replayTrack(t.id)">回放</el-button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.track-panel {
  padding: 8px 12px;
  font-size: 12px;
  border-top: 1px solid var(--border-color);
}

.section-title {
  font-weight: 600;
  color: #e8f4ff;
  margin-bottom: 8px;
}

.recording {
  color: #ef5350;
  font-weight: 600;
  margin-bottom: 8px;
  animation: blink 1s infinite;
}

.replay {
  color: #66bb6a;
  margin-bottom: 8px;
  font-size: 11px;
}

@keyframes blink {
  50% {
    opacity: 0.5;
  }
}

.btn-row {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}

.track-row {
  display: flex;
  justify-content: space-between;
  padding: 4px 0;
  color: #8ba3c7;
}
</style>

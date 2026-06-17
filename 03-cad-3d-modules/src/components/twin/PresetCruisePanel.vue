<script setup lang="ts">
import { ref } from 'vue';
import { useDigitalTwinStore } from '@/stores/digitalTwin';

const twin = useDigitalTwinStore();
const presetName = ref('预置点A');
</script>

<template>
  <div class="preset-panel">
    <div class="section-title">预置点 & 巡航</div>
    <div class="row">
      <el-input v-model="presetName" size="small" placeholder="预置点名称" />
      <el-button size="small" type="primary" @click="twin.savePreset(presetName)">保存</el-button>
    </div>
    <div v-for="p in twin.presets" :key="p.id" class="preset-row">
      <span>{{ p.name }}</span>
      <el-button size="small" text type="primary" @click="twin.gotoPreset(p.id)">切换</el-button>
    </div>
    <div class="cruise-row">
      <span>轮巡间隔</span>
      <el-input-number v-model="twin.cruiseConfig.intervalSec" :min="3" :max="60" size="small" />
      <span>秒</span>
    </div>
    <div v-if="twin.cruiseConfig.running" class="cruise-status">
      巡航中 · 预置点 {{ twin.cruiseConfig.currentPresetIndex + 1 }}/{{ twin.cruiseConfig.presetIds.length }}
      · 间隔 {{ twin.cruiseConfig.intervalSec }}s
    </div>
    <div class="btn-row">
      <el-button size="small" type="warning" @click="twin.startCruise">启动巡航</el-button>
      <el-button size="small" @click="twin.stopCruise">停止</el-button>
    </div>
  </div>
</template>

<style scoped lang="scss">
.preset-panel {
  padding: 8px 12px;
  font-size: 12px;
}

.section-title {
  font-weight: 600;
  color: #e8f4ff;
  margin-bottom: 8px;
}

.row {
  display: flex;
  gap: 6px;
  margin-bottom: 8px;
}

.preset-row {
  display: flex;
  justify-content: space-between;
  padding: 4px 0;
  color: #8ba3c7;
}

.cruise-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 10px 0;
  color: var(--text-muted);
}

.cruise-status {
  padding: 6px 8px;
  background: rgba(255, 167, 38, 0.12);
  color: #ffa726;
  border-radius: 4px;
  margin-bottom: 8px;
  font-size: 11px;
}

.btn-row {
  display: flex;
  gap: 8px;
}
</style>

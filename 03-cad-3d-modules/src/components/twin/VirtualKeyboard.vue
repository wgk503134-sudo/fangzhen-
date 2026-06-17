<script setup lang="ts">
import { useDigitalTwinStore } from '@/stores/digitalTwin';

const twin = useDigitalTwinStore();

const dirs = [
  { key: 'up', label: '↑', row: 0, col: 1 },
  { key: 'left', label: '←', row: 1, col: 0 },
  { key: 'stop', label: '■', row: 1, col: 1 },
  { key: 'right', label: '→', row: 1, col: 2 },
  { key: 'down', label: '↓', row: 2, col: 1 },
] as const;
</script>

<template>
  <div class="vkeyboard">
    <div class="section-title">虚拟网络键盘</div>
    <div class="ptz-grid">
      <el-button
        v-for="d in dirs"
        :key="d.key"
        size="small"
        :type="d.key === 'stop' ? 'danger' : 'primary'"
        :style="{ gridRow: d.row + 1, gridColumn: d.col + 1 }"
        @click="twin.handleKeyboardPtz(d.key)"
      >
        {{ d.label }}
      </el-button>
    </div>
    <div class="btn-row">
      <el-button size="small" @click="twin.handleZoom('zoom-in')">变倍+</el-button>
      <el-button size="small" @click="twin.handleZoom('zoom-out')">变倍−</el-button>
    </div>
    <div class="btn-row">
      <el-button size="small" @click="twin.handleFocus('focus-near')">聚焦近</el-button>
      <el-button size="small" @click="twin.handleFocus('focus-far')">聚焦远</el-button>
    </div>
    <div class="stat">操作次数：{{ twin.keyboardActions.length }} · 延迟 {{ twin.syncLatency }}ms</div>
  </div>
</template>

<style scoped lang="scss">
.vkeyboard {
  padding: 12px;
  border-top: 1px solid var(--border-color);
  font-size: 12px;
}

.section-title {
  font-weight: 600;
  font-size: 13px;
  color: #e8f4ff;
  margin-bottom: 10px;
}

.ptz-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(3, 36px);
  gap: 4px;
  max-width: 140px;
  margin: 0 auto 10px;
}

.btn-row {
  display: flex;
  gap: 6px;
  justify-content: center;
  margin-bottom: 6px;
}

.stat {
  text-align: center;
  font-size: 10px;
  color: #4fc3f7;
  margin-top: 8px;
}
</style>

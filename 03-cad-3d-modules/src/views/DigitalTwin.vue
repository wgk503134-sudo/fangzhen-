<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { ElMessage } from 'element-plus';
import { Download } from '@element-plus/icons-vue';
import VideoWall from '@/components/twin/VideoWall.vue';
import CameraList from '@/components/twin/CameraList.vue';
import VirtualKeyboard from '@/components/twin/VirtualKeyboard.vue';
import PresetCruisePanel from '@/components/twin/PresetCruisePanel.vue';
import TrackRecordPanel from '@/components/twin/TrackRecordPanel.vue';
import AlarmPanel from '@/components/twin/AlarmPanel.vue';
import TwinScorePanel from '@/components/twin/TwinScorePanel.vue';
import TwinEvidencePanel from '@/components/twin/TwinEvidencePanel.vue';
import { useDigitalTwinStore } from '@/stores/digitalTwin';
import { useDemoStore } from '@/stores/demo';
import { SCORE_MODULES } from '@/data/scoreItems';
import type { WallLayoutMode } from '@/data/twinDevices';

const twin = useDigitalTwinStore();
const demo = useDemoStore();

const roamTargetCell = ref(1);

const moduleConfig = SCORE_MODULES.find((m) => m.id === 'digital-twin')!;

const earned = () =>
  moduleConfig.items
    .filter((i) => demo.completedIds.includes(i.id))
    .reduce((s, i) => s + i.points, 0);

onMounted(() => {
  if (!demo.logs.some((l) => l.module.includes('孪生') && l.action === '页面加载')) {
    demo.addLog('页面加载', '数字孪生', '4×3 虚拟电视墙与网络键盘演示已就绪', 'info');
  }
});

function switchSplit(layout: WallLayoutMode) {
  twin.switchLayout(layout);
  ElMessage.success(`已切换为 ${layout}`);
}

function doRoam() {
  const from = twin.selectedWallCellId ?? 0;
  twin.roamWindow(from, roamTargetCell.value);
}

function exportReport() {
  const name = twin.exportTwinReport();
  ElMessage.success(`已导出：${name}`);
}
</script>

<template>
  <div class="digital-twin">
    <div class="dt-header">
      <div>
        <h2 class="title">{{ moduleConfig.name }}</h2>
        <span class="score-tag">分值 {{ moduleConfig.totalPoints }} 分 · 当前 {{ earned() }}/{{ moduleConfig.totalPoints }}</span>
      </div>
      <el-button :icon="Download" size="small" type="success" @click="exportReport">导出孪生记录 JSON</el-button>
    </div>

    <div class="dt-body">
      <aside class="left-panel">
        <CameraList />
        <VirtualKeyboard />
      </aside>

      <main class="center-panel">
        <VideoWall />
      </main>

      <aside class="right-panel">
        <TwinScorePanel />
        <AlarmPanel />
        <TwinEvidencePanel />
      </aside>
    </div>

    <div class="bottom-bar">
      <span class="bar-label">分屏</span>
      <el-button size="small" @click="switchSplit('split-1')">1 分屏</el-button>
      <el-button size="small" @click="switchSplit('split-2')">2 分屏</el-button>
      <el-button size="small" @click="switchSplit('split-6')">6 分屏</el-button>
      <el-button size="small" @click="switchSplit('grid-12')">12 宫格</el-button>

      <el-divider direction="vertical" />

      <span class="bar-label">漫游</span>
      <el-input-number v-model="roamTargetCell" :min="0" :max="11" size="small" />
      <el-button size="small" type="primary" plain @click="doRoam">移动到目标窗口</el-button>

      <el-divider direction="vertical" />

      <PresetCruisePanel class="inline-preset" />
      <TrackRecordPanel class="inline-track" />
    </div>
  </div>
</template>

<style scoped lang="scss">
.digital-twin {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 52px - 40px);
  margin: -20px -24px;
  padding: 12px 16px;
  background: var(--bg-base);
}

.dt-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #e8f4ff;
}

.score-tag {
  font-size: 12px;
  color: var(--text-muted);
}

.dt-body {
  flex: 1;
  display: flex;
  gap: 10px;
  min-height: 0;
}

.left-panel {
  width: 240px;
  flex-shrink: 0;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  overflow-y: auto;
}

.center-panel {
  flex: 1;
  display: flex;
  min-width: 0;
}

.right-panel {
  width: 300px;
  flex-shrink: 0;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  overflow-y: auto;
}

.bottom-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
  padding: 10px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: 8px;
}

.bar-label {
  font-size: 12px;
  color: var(--text-muted);
}

.inline-preset,
.inline-track {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: none;
  padding: 0;
}

:deep(.inline-preset .section-title),
:deep(.inline-track .section-title) {
  display: none;
}

:deep(.inline-preset .preset-panel),
:deep(.inline-track .track-panel) {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  border: none;
  padding: 0;
}
</style>

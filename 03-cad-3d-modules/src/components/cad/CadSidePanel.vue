<script setup lang="ts">
import { ref } from 'vue';
import { Plus, View, Hide, Lock, Unlock, CircleCheck } from '@element-plus/icons-vue';
import { useCadStore } from '@/stores/cad';
import { useDemoStore } from '@/stores/demo';
import { SCORE_MODULES } from '@/data/scoreItems';
import CadConnectionPanel from '@/components/cad/CadConnectionPanel.vue';
import CadExportVerifyPanel from '@/components/cad/CadExportVerifyPanel.vue';
import CadFilePanel from '@/components/cad/CadFilePanel.vue';

const cad = useCadStore();
const demo = useDemoStore();
const activeTab = ref('rules');

const cadScoreItems = SCORE_MODULES.find((m) => m.id === 'cad-editor')?.items ?? [];
const cadLogs = demo.logs.filter((l) => l.module === 'CAD 图纸').slice(0, 8);

function addLayer() {
  const name = `图层${cad.layers.length + 1}`;
  cad.addLayer(name);
  demo.addLog('新建图层', 'CAD 图纸', `已创建图层「${name}」`, 'success');
}

function toggleVisible(id: string) {
  cad.toggleLayerVisible(id);
}

function toggleLock(id: string) {
  cad.toggleLayerLock(id);
}

function selectLayer(id: string) {
  cad.setActiveLayer(id);
}
</script>

<template>
  <div class="side-panel">
    <el-tabs v-model="activeTab" class="side-tabs">
      <el-tab-pane label="规则配置" name="rules">
        <div class="section">
          <div class="section-head">
            <span>图层管理</span>
            <el-button :icon="Plus" size="small" text @click="addLayer">新建</el-button>
          </div>
          <div
            v-for="layer in cad.layers"
            :key="layer.id"
            class="layer-row"
            :class="{ active: cad.activeLayerId === layer.id }"
            @click="selectLayer(layer.id)"
          >
            <span class="layer-dot" :style="{ background: layer.color }" />
            <span class="layer-name">{{ layer.name }}</span>
            <el-button :icon="layer.visible ? View : Hide" size="small" text @click.stop="toggleVisible(layer.id)" />
            <el-button :icon="layer.locked ? Lock : Unlock" size="small" text @click.stop="toggleLock(layer.id)" />
          </div>
        </div>
        <CadConnectionPanel />
      </el-tab-pane>

      <el-tab-pane label="导出核验" name="export">
        <CadExportVerifyPanel />
        <CadFilePanel />
      </el-tab-pane>

      <el-tab-pane label="验收日志" name="score">
        <div class="section">
          <div class="section-head">评分验收项</div>
          <div
            v-for="item in cadScoreItems"
            :key="item.id"
            class="score-item"
            :class="{ done: demo.completedIds.includes(item.id) }"
          >
            <span>{{ item.title }} ({{ item.points }}分)</span>
            <el-icon v-if="demo.completedIds.includes(item.id)" color="#66bb6a"><CircleCheck /></el-icon>
          </div>
        </div>
        <div class="section log-section">
          <div class="section-head">操作日志</div>
          <div v-for="log in cadLogs" :key="log.id" class="log-row">
            <span class="log-time">{{ new Date(log.timestamp).toLocaleTimeString('zh-CN') }}</span>
            <span class="log-action">{{ log.action }}</span>
            <span class="log-msg">{{ log.message }}</span>
          </div>
          <el-empty v-if="!cadLogs.length" description="暂无 CAD 操作" :image-size="40" />
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<style scoped lang="scss">
.side-panel {
  height: 100%;
  display: flex;
  flex-direction: column;
  font-size: 12px;
}

.side-tabs {
  height: 100%;
  display: flex;
  flex-direction: column;

  :deep(.el-tabs__header) {
    margin: 0;
    padding: 0 8px;
  }

  :deep(.el-tabs__content) {
    flex: 1;
    overflow-y: auto;
    padding: 8px 12px;
  }
}

.section {
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-color);
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 600;
  font-size: 13px;
  color: #e8f4ff;
  margin-bottom: 8px;
}

.layer-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 4px;
  cursor: pointer;
  margin-bottom: 4px;

  &.active {
    background: rgba(79, 195, 247, 0.12);
    border: 1px solid rgba(79, 195, 247, 0.3);
  }
}

.layer-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.layer-name {
  flex: 1;
}

.score-item {
  display: flex;
  justify-content: space-between;
  padding: 6px 0;
  color: var(--text-muted);

  &.done {
    color: #66bb6a;
  }
}

.log-section {
  border-bottom: none;
}

.log-row {
  padding: 4px 0;
  border-bottom: 1px dashed rgba(255, 255, 255, 0.06);
  line-height: 1.4;
}

.log-time {
  color: var(--text-muted);
  margin-right: 6px;
}

.log-action {
  color: #4fc3f7;
  margin-right: 6px;
}

.log-msg {
  color: #8ba3c7;
}
</style>

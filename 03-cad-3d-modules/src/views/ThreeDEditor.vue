<script setup lang="ts">
import { onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import { Download, Upload, Refresh, View } from '@element-plus/icons-vue';
import ThreeTaskPanel from '@/components/three/ThreeTaskPanel.vue';
import ThreeScenePanel from '@/components/three/ThreeScenePanel.vue';
import ThreeSidebarTabs from '@/components/three/ThreeSidebarTabs.vue';
import { useThreeDemoStore } from '@/stores/threeDemo';
import { useDemoStore } from '@/stores/demo';
import { SCORE_MODULES } from '@/data/scoreItems';

const three = useThreeDemoStore();
const demo = useDemoStore();

const moduleConfig = SCORE_MODULES.find((m) => m.id === 'three-editor')!;

const earned = () =>
  moduleConfig.items
    .filter((i) => demo.completedIds.includes(i.id))
    .reduce((s, i) => s + i.points, 0);

onMounted(() => {
  three.markStateRestoredOnBoot();
  if (!demo.logs.some((l) => l.module.includes('3D') && l.action === '页面加载')) {
    demo.addLog('页面加载', '3D 编辑器', '3D 仿真演示场景已就绪', 'info');
  }
});

async function handleExportJson() {
  const result = await three.exportSceneJson();
  if (result) ElMessage.success('scene.json 已导出');
  else if (!three.sceneObjects.length) {
    ElMessage.warning('请先添加设备到场景，再导出 scene.json');
  }
}

async function handleExportGlb() {
  await three.exportGlb();
  ElMessage.success('原始 GLB 已导出');
}

async function handleCompress() {
  const r = await three.compressGlb();
  if (r) ElMessage.success(`压缩完成，压缩比 ${r.ratioPercent}%`);
}

async function handleUpload() {
  const r = await three.uploadForValidation();
  if (r?.success) {
    ElMessage.success(r.message);
    if (r.trainingUrl) {
      window.open(r.trainingUrl, '_blank');
    }
  } else if (r) {
    ElMessage.warning(r.message);
  } else {
    ElMessage.warning('上传验证未完成，请按右侧「场景扩充验收流程」逐步操作');
  }
}

async function handleRestore() {
  const ok = await three.restoreFromStorage();
  if (ok) ElMessage.success('场景配置已从 localStorage 恢复');
}

function openGlbViewer() {
  window.open('/glb-viewer.html', '_blank');
}
</script>

<template>
  <div class="three-editor">
    <header class="three-header">
      <div class="header-left">
        <h2 class="title">{{ moduleConfig.name }}</h2>
        <span class="score-tag">
          {{ earned() }}/{{ moduleConfig.totalPoints }} 分
          <span v-if="three.lastLoadTimeMs" class="load-hint">· 加载 {{ three.lastLoadTimeMs }}ms</span>
          <span v-if="three.lastOpMs" class="load-hint">· {{ three.lastOpLabel }} {{ three.lastOpMs }}ms</span>
        </span>
      </div>
      <div class="header-actions">
        <el-button size="small" :icon="Download" :loading="three.busy" type="primary" @click="handleExportJson">
          scene.json
        </el-button>
        <el-button size="small" :icon="Download" :loading="three.busy" type="success" @click="handleExportGlb">
          原始 GLB
        </el-button>
        <el-button size="small" :loading="three.busy" type="warning" @click="handleCompress">
          压缩 GLB
        </el-button>
        <el-button size="small" :icon="Upload" :loading="three.busy" @click="handleUpload">
          上传验证
        </el-button>
        <el-button size="small" :icon="Refresh" @click="handleRestore">
          恢复配置
        </el-button>
        <el-button size="small" :icon="View" plain @click="openGlbViewer">
          GLB 预览
        </el-button>
      </div>
    </header>

    <div class="three-body">
      <aside class="left-panel panel-shell">
        <div class="panel-head">设备库</div>
        <div class="left-panel-body">
          <ThreeTaskPanel />
        </div>
      </aside>
      <main class="center-panel panel-shell">
        <ThreeScenePanel />
      </main>
      <aside class="right-panel panel-shell">
        <ThreeSidebarTabs />
      </aside>
    </div>
  </div>
</template>

<style scoped lang="scss">
.three-editor {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 52px - 40px);
  margin: -20px -24px;
  padding: 10px 14px;
  background: var(--bg-base);
  gap: 8px;
}

.three-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: 8px;
}

.header-left {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  color: #e8f4ff;
}

.score-tag {
  font-size: 11px;
  color: var(--text-muted);
}

.load-hint {
  color: #4fc3f7;
}

.header-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: flex-end;
}

.three-body {
  flex: 1;
  display: grid;
  grid-template-columns: 240px 1fr 340px;
  gap: 8px;
  min-height: 0;
}

.panel-shell {
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  overflow: hidden;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.panel-head {
  flex-shrink: 0;
  padding: 8px 12px;
  font-size: 12px;
  font-weight: 600;
  color: #e8f4ff;
  border-bottom: 1px solid var(--border-color);
  background: rgba(0, 0, 0, 0.12);
}

.left-panel {
  min-width: 0;
}

.left-panel-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;

  &::-webkit-scrollbar {
    width: 6px;
  }

  &::-webkit-scrollbar-thumb {
    background: rgba(79, 195, 247, 0.35);
    border-radius: 3px;
  }

  &::-webkit-scrollbar-track {
    background: transparent;
  }
}

.center-panel {
  min-width: 0;
}

.right-panel {
  min-width: 0;
}

@media (max-width: 1200px) {
  .three-body {
    grid-template-columns: 220px 1fr 300px;
  }
}
</style>

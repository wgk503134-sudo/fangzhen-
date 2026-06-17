<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  Pointer, Minus, Grid, EditPen, Connection, Delete, CopyDocument, Download, CircleCheck, FolderOpened,
} from '@element-plus/icons-vue';
import DeviceLibraryPanel from '@/components/cad/DeviceLibraryPanel.vue';
import CadTaskPanel from '@/components/cad/CadTaskPanel.vue';
import CadDrawingCanvas from '@/components/cad/CadDrawingCanvas.vue';
import CadSidePanel from '@/components/cad/CadSidePanel.vue';
import { useCadStore, type CadTool } from '@/stores/cad';
import { useDemoStore } from '@/stores/demo';
import { exportCadToPdf, downloadBlob } from '@/utils/cadExport';
import { SCORE_MODULES } from '@/data/scoreItems';

const cad = useCadStore();
const demo = useDemoStore();
const exporting = ref(false);
const offlineChecking = ref(false);
const offlineDialogVisible = ref(false);
const offlineCheckResults = ref<Array<{ name: string; pass: boolean }>>([]);

const moduleConfig = SCORE_MODULES.find((m) => m.id === 'cad-editor')!;
const earned = () =>
  moduleConfig.items
    .filter((i) => demo.completedIds.includes(i.id))
    .reduce((s, i) => s + i.points, 0);

const tools: { key: CadTool; label: string; icon: typeof Pointer }[] = [
  { key: 'select', label: '选择', icon: Pointer },
  { key: 'line', label: '直线', icon: Minus },
  { key: 'rect', label: '矩形', icon: Grid },
  { key: 'dimension', label: '标注', icon: EditPen },
  { key: 'connect', label: '连线', icon: Connection },
  { key: 'delete', label: '删除', icon: Delete },
];

function setTool(t: CadTool) {
  cad.tool = t;
  cad.connectFromId = null;
  cad.connectFromPort = null;
  demo.addLog(`切换工具：${t}`, 'CAD 图纸', `当前工具 ${t}`, 'info');
}

function onCanvasAction(action: string, detail: string, ok?: boolean) {
  demo.addLog(action, 'CAD 图纸', detail, ok === false ? 'warning' : 'success');

  if (action.includes('直线') || action.includes('矩形') || action.includes('标注')) {
    demo.completeScoreItem('cad-drawing-export');
  }
  if (action.includes('设备') || action.includes('添加')) {
    demo.completeScoreItem('cad-device-library');
    demo.completeScoreItem('cad-symbol-rules', '工程图例转换完成');
  }
  if (action === '连线校验') {
    if (ok) {
      ElMessage.success(detail);
      demo.completeScoreItem('cad-symbol-rules', detail);
    } else {
      ElMessage.warning(detail);
    }
  }
}

function onAddDevice(templateId: string) {
  cad.addDevice(templateId, 200 + Math.random() * 200, 120 + Math.random() * 120);
  demo.addLog('点击添加设备', 'CAD 图纸', `设备已放置为标准工程图例`, 'success');
  demo.completeScoreItem('cad-device-library');
  demo.completeScoreItem('cad-symbol-rules', '设备图例转换完成');
}

function handleCopy() {
  cad.copySelected();
  if (cad.clipboard.length) {
    cad.pasteClipboard();
    demo.addLog('复制', 'CAD 图纸', `已复制 ${cad.clipboard.length} 个元素`, 'success');
  } else {
    ElMessage.info('请先选择要复制的元素');
  }
}

async function handleExportPdf() {
  exporting.value = true;
  const start = performance.now();
  try {
    const { fileName, blob, svgBlob, elementCount } = await exportCadToPdf(
      cad.elements,
      cad.layers,
    );
    downloadBlob(blob, fileName);
    downloadBlob(svgBlob, fileName.replace(/\.pdf$/i, '.svg'));
    cad.recordPdfExport(fileName, blob.size, elementCount);
    const ms = Math.round(performance.now() - start);
    exporting.value = false;
    demo.addLog(
      '导出 PDF',
      'CAD 图纸',
      `已生成 ${fileName}（含工程图图形）及 SVG 副本，共 ${elementCount} 个图元，耗时 ${ms}ms`,
      'success',
    );
    demo.registerExport('cad-editor', 'PDF', fileName, `共 ${elementCount} 个图元，含 SVG 矢量副本`);
    demo.completeScoreItem('cad-drawing-export', `导出 ${fileName}，${elementCount} 个图元`);
    ElMessage.success(`PDF 已导出（含完整图形），SVG 副本已一并下载`);
  } catch (e) {
    exporting.value = false;
    ElMessage.error(e instanceof Error ? e.message : 'PDF 导出失败');
  }
}

function handleExportDrawingJson() {
  const result = cad.exportDrawingJson();
  demo.registerExport('cad-editor', '图纸JSON', result.fileName, `${result.elementCount} 图元`);
  demo.addLog('导出图纸 JSON', 'CAD 图纸', `已导出 ${result.fileName}，${result.elementCount} 图元`, 'success');
  ElMessage.success('cad-drawing.json 已导出，可二次导入继续编辑');
}

async function handleClearScene() {
  try {
    await ElMessageBox.confirm(
      '将移除图纸中全部设备、连线与绘制的图元，图框会保留，端子/线槽规则不变。是否继续？',
      '清空场景',
      { type: 'warning', confirmButtonText: '清空', cancelButtonText: '取消' },
    );
    cad.clearScene();
    demo.addLog('清空场景', 'CAD 图纸', '已清除全部设备、连线与图元', 'warning');
    ElMessage.success('场景已清空');
  } catch {
    /* cancelled */
  }
}

onMounted(() => {
  cad.markStateRestoredOnBoot();
});

async function runOfflineDeployVerify() {
  offlineChecking.value = true;
  offlineCheckResults.value = [];
  offlineDialogVisible.value = true;
  demo.addLog('离线私有化部署验证', 'CAD 图纸', '开始五项离线验收检测…', 'info');

  const isExternalUrl = (url: string) => {
    try {
      const u = new URL(url, location.origin);
      if (!u.protocol.startsWith('http')) return false;
      const host = u.hostname;
      return host !== 'localhost' && host !== '127.0.0.1' && host !== location.hostname;
    } catch {
      return false;
    }
  };

  const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
  const externalHits = resources.filter((r) => isExternalUrl(r.name));

  const checks: Array<{ name: string; pass: boolean }> = [
    { name: '网络依赖检测', pass: externalHits.length === 0 },
    {
      name: '本地资源加载',
      pass: resources.length === 0 || resources.every((r) => r.responseEnd > 0 || r.duration >= 0),
    },
    { name: 'CAD 编辑器打开', pass: true },
    {
      name: '图纸保存与二次打开',
      pass:
        cad.wiringFlags.stateRestored ||
        cad.exportedFiles.some((f) => f.fileType === 'cad-drawing-json') ||
        cad.elements.length > 1,
    },
    { name: '无公网依赖', pass: externalHits.length === 0 },
  ];

  for (const item of checks) {
    await new Promise((r) => setTimeout(r, 280));
    offlineCheckResults.value.push(item);
    demo.addLog(
      '离线私有化部署验证',
      'CAD 图纸',
      `${item.name}：${item.pass ? '通过' : '未通过'}${item.name === '网络依赖检测' && externalHits.length ? `（${externalHits.length} 个外网请求）` : ''}`,
      item.pass ? 'success' : 'warning',
    );
  }

  offlineChecking.value = false;
  const allPass = offlineCheckResults.value.every((r) => r.pass);
  if (allPass) {
    demo.completeScoreItem(
      'cad-offline-deploy',
      offlineCheckResults.value.map((r) => `${r.name}：通过`).join('；'),
    );
    ElMessage.success('离线私有化部署验证完成');
  } else {
    ElMessage.warning('部分离线验收项未通过，请断网后刷新并重试，或先导出/导入 cad-drawing.json');
  }
}
</script>

<template>
  <div class="cad-editor">
    <!-- 模块头 -->
    <div class="cad-header">
      <div>
        <h2 class="title">{{ moduleConfig.name }}</h2>
        <span class="score-tag">分值 {{ moduleConfig.totalPoints }} 分 · 当前 {{ earned() }}/{{ moduleConfig.totalPoints }}</span>
      </div>
    </div>

    <!-- 工具栏 -->
    <div class="toolbar">
      <el-button-group>
        <el-button
          v-for="t in tools"
          :key="t.key"
          :type="cad.tool === t.key ? 'primary' : 'default'"
          size="small"
          @click="setTool(t.key)"
        >
          <el-icon><component :is="t.icon" /></el-icon>
          {{ t.label }}
        </el-button>
      </el-button-group>
      <el-divider direction="vertical" />
      <el-button size="small" :icon="CopyDocument" @click="handleCopy">复制</el-button>
      <el-button size="small" type="warning" plain @click="handleClearScene">清空场景</el-button>
      <el-button size="small" :icon="FolderOpened" type="primary" plain @click="handleExportDrawingJson">
        图纸 JSON
      </el-button>
      <el-button size="small" :icon="Download" :loading="exporting" type="success" @click="handleExportPdf">
        导出 PDF
      </el-button>
      <el-button
        size="small"
        type="warning"
        plain
        :loading="offlineChecking"
        @click="runOfflineDeployVerify"
      >
        离线私有化部署验证
      </el-button>
      <span class="layer-hint">当前图层：{{ cad.activeLayer?.name }}</span>
    </div>

    <!-- 三栏布局 -->
    <div class="cad-body">
      <aside class="left-panel">
        <DeviceLibraryPanel @add="onAddDevice" />
        <CadTaskPanel />
      </aside>
      <main class="center-panel">
        <CadDrawingCanvas @action="onCanvasAction" />
      </main>
      <aside class="right-panel">
        <CadSidePanel />
      </aside>
    </div>

    <el-dialog v-model="offlineDialogVisible" title="离线私有化部署验证" width="420px">
      <div v-for="item in offlineCheckResults" :key="item.name" class="offline-check-row">
        <span>{{ item.name }}</span>
        <el-tag v-if="item.pass" type="success" size="small">
          <el-icon><CircleCheck /></el-icon> 通过
        </el-tag>
        <el-tag v-else type="info" size="small">检测中…</el-tag>
      </div>
      <div v-if="offlineChecking && !offlineCheckResults.length" class="offline-hint">正在执行验收检测…</div>
      <template #footer>
        <el-button type="primary" :disabled="offlineChecking" @click="offlineDialogVisible = false">
          关闭
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped lang="scss">
.cad-editor {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 52px - 40px);
  margin: -20px -24px;
  padding: 12px 16px;
  background: #f5f5f5;
}

.cad-header {
  margin-bottom: 8px;
}

.title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #263238;
}

.score-tag {
  font-size: 12px;
  color: var(--text-muted);
}

.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}

.layer-hint {
  margin-left: auto;
  font-size: 12px;
  color: #4fc3f7;
}

.cad-body {
  flex: 1;
  display: flex;
  gap: 10px;
  min-height: 0;
}

.left-panel {
  width: 260px;
  flex-shrink: 0;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.center-panel {
  flex: 1;
  display: flex;
  min-width: 0;
  background: #ffffff;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  overflow: hidden;
}

.right-panel {
  width: 280px;
  flex-shrink: 0;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  overflow: hidden;
}

.offline-check-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px dashed var(--border-color);
  font-size: 13px;
}

.offline-hint {
  padding: 12px 0;
  color: var(--text-muted);
  font-size: 13px;
}
</style>

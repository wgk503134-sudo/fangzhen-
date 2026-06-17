<script setup lang="ts">
import { ref } from 'vue';
import { ElMessage } from 'element-plus';
import { FolderOpened, UploadFilled } from '@element-plus/icons-vue';
import { useCadStore } from '@/stores/cad';
import { TOOL_MODEL_CATALOG } from '@/data/toolModels';

const cad = useCadStore();
const drawingJsonInputRef = ref<HTMLInputElement | null>(null);
const toolFileInputRef = ref<HTMLInputElement | null>(null);

function openDrawingJsonPicker() {
  drawingJsonInputRef.value?.click();
}

function openToolFilePicker() {
  toolFileInputRef.value?.click();
}

async function onDrawingJsonChange(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const text = await file.text();
  const result = await cad.importDrawingJsonFile(text, file.name);
  ElMessage[result.ok ? 'success' : 'warning'](result.message);
  (e.target as HTMLInputElement).value = '';
}

function onToolFileChange(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const result = cad.registerToolFromFileName(file.name);
  ElMessage[result.ok ? 'success' : 'warning'](result.message);
  (e.target as HTMLInputElement).value = '';
}

function registerSampleTool(toolId: string) {
  const tool = TOOL_MODEL_CATALOG.find((t) => t.id === toolId);
  if (!tool) return;
  const result = cad.registerToolFromFileName(`${toolId}.glb`);
  ElMessage[result.ok ? 'success' : 'warning'](result.message);
}

function toggleLogic(id: string) {
  const rule = cad.logicRules.find((r) => r.id === id);
  if (rule) cad.configureLogicRule(id, { enabled: !rule.enabled });
}
</script>

<template>
  <div class="task-panel">
    <div class="section">
      <div class="section-title">导入图纸（继续编辑）</div>
      <p class="hint">导入 cad-drawing.json 恢复图层、设备、连线与规则，与 3D scene.json 用法一致。</p>
      <input
        ref="drawingJsonInputRef"
        type="file"
        accept=".json,application/json"
        class="file-hidden"
        @change="onDrawingJsonChange"
      />
      <el-button size="small" type="primary" plain :icon="FolderOpened" @click="openDrawingJsonPicker">
        选择 cad-drawing.json
      </el-button>
    </div>

    <div class="section">
      <div class="section-title">识别场景工具（规则/连线选项）</div>
      <p class="hint">
        与 3D 一致：按 GLB 文件名识别工具类型；画布连线时点击两个设备图例即可，按模型本体直连。
      </p>
      <input
        ref="toolFileInputRef"
        type="file"
        accept=".glb,.gltf"
        class="file-hidden"
        @change="onToolFileChange"
      />
      <div class="btn-row">
        <el-button size="small" type="success" plain @click="registerSampleTool('tool-screwdriver')">
          注册螺丝刀
        </el-button>
        <el-button size="small" type="success" plain @click="registerSampleTool('tool-wrench')">
          注册扳手
        </el-button>
      </div>
      <el-button size="small" type="warning" plain :icon="UploadFilled" @click="openToolFilePicker">
        选择工具 GLB 文件名识别…
      </el-button>
    </div>

    <div class="section">
      <div class="section-title">线型仿真逻辑</div>
      <p v-if="cad.logicRules.some((r) => r.id.startsWith('logic-tool-'))" class="hint">
        含已识别工具的专用仿真规则（与 3D 同步合并）。
      </p>
      <div v-for="r in cad.logicRules" :key="r.id" class="row">
        <el-switch :model-value="r.enabled" size="small" @change="toggleLogic(r.id)" />
        <div class="logic-text">
          <span>{{ r.name }}</span>
          <el-tag v-if="r.id.startsWith('logic-tool-')" size="small" type="success">工具</el-tag>
          <small>{{ r.behavior }}</small>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.task-panel {
  padding: 10px 12px;
  font-size: 12px;
  border-top: 1px solid var(--border-color);
  max-height: 280px;
  overflow-y: auto;
}

.section {
  margin-bottom: 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--border-color);

  &:last-child {
    border-bottom: none;
  }
}

.section-title {
  font-weight: 600;
  color: #e8f4ff;
  margin-bottom: 6px;
}

.hint {
  margin: 0 0 8px;
  font-size: 10px;
  color: var(--text-muted);
  line-height: 1.4;
}

.file-hidden {
  display: none;
}

.btn-row {
  display: flex;
  gap: 6px;
  margin-bottom: 6px;
  flex-wrap: wrap;
}

.row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 4px 0;
}

.logic-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11px;
  color: #8ba3c7;

  small {
    color: var(--text-muted);
    font-size: 10px;
  }
}
</style>

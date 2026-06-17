<script setup lang="ts">
import { ref } from 'vue';
import { ElMessage } from 'element-plus';
import { UploadFilled, FolderOpened } from '@element-plus/icons-vue';
import { useThreeDemoStore } from '@/stores/threeDemo';
import { MODEL_LIBRARY_GROUPS, findManifest } from '@/data/threeModelManifest';
import { TOOL_SAMPLE_GLB_FILES, getToolSamplePublicPath } from '@/data/toolModels';
import { formatBytes } from '@/utils/threeExport';

const three = useThreeDemoStore();
const fileInputRef = ref<HTMLInputElement | null>(null);
const sceneJsonInputRef = ref<HTMLInputElement | null>(null);
const pendingFile = ref<File | null>(null);

async function addModel(manifestId: string) {
  const m = findManifest(manifestId);
  const legacyId = m?.legacyTemplateId ?? manifestId;
  await three.addModelByTemplate(legacyId);
  ElMessage.success(`已添加 ${m?.name ?? manifestId}`);
}

function onModelDragStart(event: DragEvent, manifestId: string) {
  event.dataTransfer?.setData('application/x-sec-model-id', manifestId);
  if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
}

function openFilePicker() {
  fileInputRef.value?.click();
}

function openSceneJsonPicker() {
  sceneJsonInputRef.value?.click();
}

function isExportedSceneGlb(fileName: string): boolean {
  return /security-scene/i.test(fileName);
}

function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  if (!/\.(glb|gltf)$/i.test(file.name)) {
    ElMessage.warning('请选择 .glb 或 .gltf 文件');
    input.value = '';
    return;
  }
  if (isExportedSceneGlb(file.name)) {
    ElMessage.warning(
      '请勿选择顶栏导出的 security-scene-*.glb。请用 public/models/samples/ 下的 demo-box.glb 或 demo-duck.glb，或自备 glTF 2.0 模型',
    );
    input.value = '';
    return;
  }
  pendingFile.value = file;
}

function onSceneJsonChange(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  void handleImportSceneJson(file);
  input.value = '';
}

function clearPendingFile() {
  pendingFile.value = null;
  if (fileInputRef.value) fileInputRef.value.value = '';
}

async function handleImportSceneJson(file: File) {
  const result = await three.importSceneJsonFile(file);
  if (result.ok) ElMessage.success(`场景已导入：${file.name}`);
  else ElMessage.warning(result.message || 'scene.json 导入失败，请确认文件格式');
}

async function importGlbFile(file: File) {
  if (isExportedSceneGlb(file.name)) {
    ElMessage.warning(
      '这是整场景导出的 GLB，不能作为「外部模型」导入。恢复编辑请用 scene.json；场景扩充请选其他 GLB 文件',
    );
    return;
  }
  const result = await three.importExternalModel(file);
  if (result) {
    ElMessage.success(`已导入模型 ${file.name}，请在 3D 视图中查看（已自动缩放并聚焦）`);
  } else {
    ElMessage.error(`导入失败：${file.name}，请查看右侧「验收日志」`);
  }
}

async function handleImportGlb() {
  if (!pendingFile.value) {
    openFilePicker();
    return;
  }
  const file = pendingFile.value;
  await importGlbFile(file);
  clearPendingFile();
}

async function importSampleModel(fileName: string) {
  try {
    const res = await fetch(`/models/samples/${fileName}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const file = new File([blob], fileName, { type: 'model/gltf-binary' });
    await importGlbFile(file);
  } catch {
    ElMessage.error(`无法加载示例 ${fileName}，请确认 dev 服务已启动`);
  }
}

function toggleLogic(id: string) {
  const rule = three.logicRules.find((r) => r.id === id);
  if (rule) three.configureLogicRule(id, { enabled: !rule.enabled });
}
</script>

<template>
  <div class="task-panel">
    <div v-for="group in MODEL_LIBRARY_GROUPS" :key="group.title" class="section">
      <div class="section-title">{{ group.title }}</div>
      <div class="model-grid">
        <el-button
          v-for="id in group.ids"
          :key="id"
          size="small"
          class="model-btn"
          draggable="true"
          :loading="three.busy"
          @click="addModel(id)"
          @dragstart="onModelDragStart($event, id)"
        >
          <span class="thumb">{{ findManifest(id)?.thumbnail }}</span>
          <span class="label">{{ findManifest(id)?.name }}</span>
        </el-button>
      </div>
    </div>

    <div class="section import-section">
      <div class="section-title">导入已导出场景（可继续编辑）</div>
      <p class="hint">
        要恢复设备、端子、连线并继续编辑，请导入 <strong>scene.json</strong>，不要导入整场景 GLB。
      </p>
      <input
        ref="sceneJsonInputRef"
        type="file"
        accept=".json,application/json"
        class="file-input-hidden"
        @change="onSceneJsonChange"
      />
      <el-button
        size="small"
        type="primary"
        plain
        class="import-btn"
        :icon="FolderOpened"
        :loading="three.busy"
        @click="openSceneJsonPicker"
      >
        选择 scene.json 导入
      </el-button>
    </div>

    <div class="section import-section">
      <div class="section-title">导入外部单个模型（场景扩充）</div>
      <p class="hint">
        用于导入<strong>外部单个</strong> GLB/GLTF（可移动/缩放/删除；无端子则无法接线）。
        <br />
        <strong>不要</strong>选顶栏导出的 <code>security-scene-*.glb</code>（那是整场景快照）。
        演示工具模型已内置在项目 <code>platform/public/models/samples/</code> 目录，开发时可一键导入，或通过下方链接下载：
      </p>
      <ul class="sample-links">
        <li v-for="t in TOOL_SAMPLE_GLB_FILES" :key="t.id">
          <strong>{{ t.name }}</strong>：
          <a :href="getToolSamplePublicPath(t.fileName)" :download="t.fileName">{{ t.fileName }}</a>
          <span class="path-hint">（本机：platform/public/models/samples/{{ t.fileName }}）</span>
        </li>
      </ul>
      <div class="sample-btns">
        <el-button
          size="small"
          type="success"
          plain
          :loading="three.busy"
          @click="importSampleModel('tool-screwdriver.glb')"
        >
          一键导入 螺丝刀
        </el-button>
        <el-button
          size="small"
          type="success"
          plain
          :loading="three.busy"
          @click="importSampleModel('tool-wrench.glb')"
        >
          一键导入 扳手
        </el-button>
        <el-button
          size="small"
          type="info"
          plain
          :loading="three.busy"
          @click="importSampleModel('demo-duck.glb')"
        >
          demo-duck
        </el-button>
      </div>
      <input
        ref="fileInputRef"
        type="file"
        accept=".glb,.gltf,model/gltf-binary,model/gltf+json"
        class="file-input-hidden"
        @change="onFileChange"
      />
      <div class="import-drop" @click="openFilePicker">
        <el-icon :size="28" color="#4fc3f7"><UploadFilled /></el-icon>
        <span>点击选择 GLB / GLTF 文件</span>
      </div>
      <div v-if="pendingFile" class="file-picked">
        <div class="file-meta">
          <strong>{{ pendingFile.name }}</strong>
          <span>{{ formatBytes(pendingFile.size) }}</span>
        </div>
        <div class="file-actions">
          <el-button size="small" text @click.stop="clearPendingFile">取消</el-button>
          <el-button size="small" type="warning" :loading="three.busy" @click.stop="handleImportGlb">
            导入到场景
          </el-button>
        </div>
      </div>
      <el-button
        v-else
        size="small"
        type="warning"
        plain
        class="import-btn"
        :loading="three.busy"
        @click="openFilePicker"
      >
        选择文件…
      </el-button>
    </div>

    <div class="section">
      <div class="section-title">线型仿真逻辑</div>
      <p v-if="three.logicRules.some((r) => r.id.startsWith('logic-tool-'))" class="hint">
        含场景中已识别工具的专用仿真规则，可在下方开关启用。
      </p>
      <div v-for="r in three.logicRules" :key="r.id" class="row">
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
}

.section {
  margin-bottom: 14px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-color);

  &:last-child {
    border-bottom: none;
  }
}

.section-title {
  font-weight: 600;
  font-size: 12px;
  color: #e8f4ff;
  margin-bottom: 8px;
}

.hint {
  margin: 0 0 8px;
  font-size: 10px;
  color: var(--text-muted);
  line-height: 1.4;

  strong {
    color: #4fc3f7;
  }
}

.model-grid {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.model-btn {
  width: 100%;
  margin: 0 !important;
  justify-content: flex-start;
  height: auto;
  padding: 6px 10px;
}

.thumb {
  margin-right: 6px;
}

.label {
  font-size: 11px;
}

.file-input-hidden {
  display: none;
}

.sample-btns {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}

.sample-links {
  margin: 0 0 8px;
  padding-left: 18px;
  font-size: 10px;
  color: var(--text-muted);
  line-height: 1.5;

  a {
    color: #4fc3f7;
  }

  .path-hint {
    display: block;
    margin-top: 2px;
    color: #78909c;
    word-break: break-all;
  }
}

.import-drop {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 16px 10px;
  border: 1px dashed #2a5080;
  border-radius: 8px;
  background: rgba(79, 195, 247, 0.04);
  cursor: pointer;
  color: #8ba3c7;
  font-size: 11px;
  transition: border-color 0.2s, background 0.2s;

  &:hover {
    border-color: #4fc3f7;
    background: rgba(79, 195, 247, 0.08);
  }
}

.file-picked {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.25);
  border: 1px solid var(--border-color);
}

.file-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-bottom: 6px;

  strong {
    color: #4fc3f7;
    font-size: 11px;
    word-break: break-all;
  }

  span {
    font-size: 10px;
    color: var(--text-muted);
  }
}

.file-actions {
  display: flex;
  justify-content: flex-end;
  gap: 4px;
}

.import-btn {
  width: 100%;
  margin-top: 4px;
}

.row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 6px 0;
  color: #8ba3c7;
}

.logic-text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11px;

  small {
    font-size: 10px;
    color: var(--text-muted);
  }
}
</style>

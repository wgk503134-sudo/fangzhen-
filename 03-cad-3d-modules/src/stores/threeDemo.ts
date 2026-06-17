import { defineStore, storeToRefs } from 'pinia';
import { ref, computed } from 'vue';
import {
  DEFAULT_LOGIC_RULES,
  type ThreeObjectCategory,
} from '@/data/threeModels';
import type {
  SharedTerminalRule,
  SharedCableTrayRule,
} from '@/data/sharedConnectionRules';
import { useConnectionRulesStore } from '@/stores/connectionRules';
import { findManifest, clonePorts, type ModelPortDefinition } from '@/data/threeModelManifest';
import { recognizeToolFromFileName, isToolDeviceType, isSceneToolObject } from '@/data/toolModels';
import { getDeviceTypeForSceneObject } from '@/utils/sceneObjectDeviceType';
import { syncThreeToolRegistry, ensureToolLogicRules } from '@/utils/sceneToolSync';
import { useSceneToolRegistry } from '@/stores/sceneToolRegistry';
import {
  getThreeEditorAdapter,
  type SceneObjectPayload,
  type ConnectionPayload,
  type ExportGlbResult,
} from '@/adapters/threeEditorAdapter';
import { useDemoStore } from '@/stores/demo';
import { downloadBlob, formatBytes, formatLoadTimeSec } from '@/utils/threeExport';
import { parseSceneJsonText } from '@/utils/sceneJsonImport';
import { sceneHasCableTray } from '@/utils/threeCableTrayRouting';
import type { ExportObjectPayload, ExportConnectionPayload } from '@/utils/threeSceneExporter';
import { exportObjectsToGlb, exportObjectsToCompressedGlb } from '@/utils/threeSceneExporter';
import {
  loadGlbFromUrl,
  computeCustomModelFitScale,
  computeCustomModelGroundY,
} from '@/utils/threeModelLoader';
import {
  saveCustomModelFile,
  removeCustomModelFile,
  createCustomModelBlobUrl,
} from '@/utils/customModelStorage';
import {
  validatePortConnectionWithRules,
  validateCableTrayPath,
} from '@/utils/threePortRules';
import type { PortPayload } from '@/adapters/threeEditorAdapter';

const STORAGE_KEY = 'sec-sim-three-demo-v1';

export type EditorMode = 'auto' | 'iframe' | 'fallback';

export interface SceneObject extends SceneObjectPayload {
  createdAt: string;
  rotation: { x: number; y: number; z: number };
  manifestId: string;
  ports: ModelPortDefinition[];
  modelSource: 'glb' | 'procedural';
  transformEdited: boolean;
  /** 当前会话内自定义 GLB 的 Blob URL（不持久化） */
  customAssetUrl?: string;
  customFileName?: string;
  customFileSizeBytes?: number;
  /** 识别到的工具 deviceType，如 TOOL_SCREWDRIVER */
  deviceType?: string;
  /** 工具目录 id，如 tool-screwdriver */
  recognizedToolId?: string;
}

export interface SceneConnection extends ConnectionPayload {
  createdAt: string;
  updatedAt: string;
}

export interface LogicRule {
  id: string;
  name: string;
  wireType: string;
  behavior: string;
  enabled: boolean;
}

export type TerminalRule = SharedTerminalRule;
export type CableTrayRule = SharedCableTrayRule;

export interface ExportedFileRecord {
  id: string;
  fileName: string;
  fileType: 'scene-json' | 'glb-raw' | 'glb-compressed';
  fileSizeBytes: number;
  detail: string;
  timestamp: string;
}

export interface CompressionResultRecord {
  id: string;
  sourceFileName: string;
  compressedFileName: string;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  ratioPercent: number;
  ratioOk: boolean;
  qualityChecks: string[];
  timestamp: string;
}

export interface UploadValidationRecord {
  id: string;
  fileName: string;
  completenessPercent: number;
  loadVerified: boolean;
  trainingLoadOk: boolean;
  loadTimeMs: number;
  issues: string[];
  checks: Array<{ name: string; passed: boolean }>;
  message: string;
  timestamp: string;
  trainingUrl?: string;
}

export const GRID_SNAP_SIZE = 0.25;

export interface ConnectDraft {
  objectId: string;
  portId: string;
}

interface WiringFlags {
  connectionAdded: boolean;
  connectionModified: boolean;
  connectionDeleted: boolean;
  logicConfigured: boolean;
  terminalConfigured: boolean;
  cableTrayConfigured: boolean;
  stateRestored: boolean;
  portConnectionAdded: boolean;
  sceneManipulated: boolean;
  customModelImported: boolean;
  trainingLoadVerified: boolean;
}

interface PersistedThreeState {
  sceneObjects: SceneObject[];
  connections: SceneConnection[];
  logicRules: LogicRule[];
  /** @deprecated 规则已迁移至 connectionRules 共享存储，仅用于旧版恢复 */
  terminalRules?: TerminalRule[];
  cableTrayRules?: CableTrayRule[];
  exportedFiles: ExportedFileRecord[];
  compressionResults: CompressionResultRecord[];
  uploadValidationResults: UploadValidationRecord[];
  selectedObjectId: string | null;
  editorMode: EditorMode;
  iframeAvailable: boolean;
  lastGlbExport: ExportGlbResult | null;
  wiringFlags: WiringFlags;
  sceneValidated: boolean;
  lastLoadTimeMs: number;
  lastCompletenessPercent: number;
  gridSnapEnabled?: boolean;
}

function genId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function defaultWiringFlags(): WiringFlags {
  return {
    connectionAdded: false,
    connectionModified: false,
    connectionDeleted: false,
    logicConfigured: false,
    terminalConfigured: false,
    cableTrayConfigured: false,
    stateRestored: false,
    portConnectionAdded: false,
    sceneManipulated: false,
    customModelImported: false,
    trainingLoadVerified: false,
  };
}

function normalizeSceneObject(raw: SceneObjectPayload & Partial<SceneObject>): SceneObject {
  const manifestId =
    raw.manifestId ??
    findManifest(raw.templateId)?.id ??
    raw.templateId;
  const manifest = findManifest(manifestId);
  const isTool = isSceneToolObject(raw);
  return {
    id: raw.id,
    templateId: raw.templateId,
    manifestId,
    name: raw.name,
    category: raw.category,
    position: raw.position ?? { x: 0, y: 0, z: 0 },
    rotation: raw.rotation ?? { x: 0, y: 0, z: 0 },
    scale: raw.scale ?? manifest?.defaultScale ?? { x: 1, y: 1, z: 1 },
    color: raw.color ?? manifest?.color ?? '#90a4ae',
    isCustom: raw.isCustom ?? false,
    ports: isTool
      ? []
      : raw.ports?.length
        ? raw.ports.map((p) => ({ ...p, position: { ...p.position } }))
        : clonePorts(manifestId),
    modelSource: raw.modelSource ?? 'procedural',
    transformEdited: raw.transformEdited ?? false,
    createdAt: raw.createdAt ?? new Date().toISOString(),
    customFileName: raw.customFileName,
    customFileSizeBytes: raw.customFileSizeBytes,
    customAssetUrl: raw.customAssetUrl,
    deviceType: raw.deviceType,
    recognizedToolId: raw.recognizedToolId,
  };
}

function revokeCustomAssetUrl(obj: SceneObject | undefined) {
  if (obj?.customAssetUrl) {
    URL.revokeObjectURL(obj.customAssetUrl);
  }
}

function revokeAllCustomAssetUrls(objects: SceneObject[]) {
  objects.forEach(revokeCustomAssetUrl);
}

function sanitizeToolSceneObjects(objects: SceneObject[]) {
  for (const obj of objects) {
    if (isSceneToolObject(obj) && obj.ports.length) {
      obj.ports = [];
    }
  }
}

function sanitizeToolConnections(objects: SceneObject[], conns: SceneConnection[]) {
  for (const conn of conns) {
    const from = objects.find((o) => o.id === conn.fromId);
    const to = objects.find((o) => o.id === conn.toId);
    if (!from || !to) continue;
    if (isSceneToolObject(from) || isSceneToolObject(to)) {
      conn.fromPortId = isSceneToolObject(from) ? '' : conn.fromPortId;
      conn.toPortId = isSceneToolObject(to) ? '' : conn.toPortId;
      conn.label = `${from.name} → ${to.name}`;
    }
  }
}

function normalizeConnection(raw: SceneConnection): SceneConnection {
  const fromId = raw.fromId ?? raw.fromObjectId ?? '';
  const toId = raw.toId ?? raw.toObjectId ?? '';
  return {
    ...raw,
    fromId,
    toId,
    fromObjectId: raw.fromObjectId ?? fromId,
    toObjectId: raw.toObjectId ?? toId,
    fromPortId: raw.fromPortId ?? '',
    toPortId: raw.toPortId ?? '',
    wireType: raw.wireType ?? raw.cableType ?? 'ethernet',
    cableType: raw.cableType ?? raw.wireType ?? 'ethernet',
    pathMode: raw.pathMode ?? 'direct',
    label: raw.label ?? `${fromId}-${toId}`,
    valid: raw.valid ?? false,
    createdAt: raw.createdAt ?? new Date().toISOString(),
    updatedAt: raw.updatedAt ?? new Date().toISOString(),
  };
}

function loadPersisted(): PersistedThreeState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as PersistedThreeState;
  } catch {
    /* ignore */
  }
  return null;
}

function toPayload(objects: SceneObject[]): SceneObjectPayload[] {
  return objects.map((o) => ({
    id: o.id,
    templateId: o.templateId,
    manifestId: o.manifestId,
    name: o.name,
    category: o.category,
    position: o.position,
    rotation: o.rotation,
    scale: o.scale,
    color: o.color,
    isCustom: o.isCustom,
    ports: o.ports as PortPayload[],
    modelSource: o.modelSource,
    transformEdited: o.transformEdited,
    customFileName: o.customFileName,
    customFileSizeBytes: o.customFileSizeBytes,
    deviceType: o.deviceType,
    recognizedToolId: o.recognizedToolId,
  }));
}

function toExportPayload(objects: SceneObject[]): ExportObjectPayload[] {
  return objects.map((o) => ({
    ...toPayload([o])[0],
    customAssetUrl: o.customAssetUrl,
    ports: o.ports as PortPayload[],
  }));
}

function toConnectionExportPayload(conns: SceneConnection[]): ExportConnectionPayload[] {
  return conns.map((c) => ({
    id: c.id,
    fromId: c.fromId,
    toId: c.toId,
    fromPortId: c.fromPortId,
    toPortId: c.toPortId,
    wireType: c.wireType,
    pathMode: c.pathMode,
    label: c.label,
  }));
}

export const useThreeDemoStore = defineStore('threeDemo', () => {
  const connectionRules = useConnectionRulesStore();
  const { terminalRules, cableTrayRules } = storeToRefs(connectionRules);
  const persisted = loadPersisted();
  const hadPersistedState = !!persisted;

  if (persisted?.terminalRules?.length || persisted?.cableTrayRules?.length) {
    connectionRules.replaceFromLegacy({
      terminalRules: persisted.terminalRules,
      cableTrayRules: persisted.cableTrayRules,
    });
  }

  const sceneObjects = ref<SceneObject[]>(
    (() => {
      const objs = (persisted?.sceneObjects ?? []).map((o) => normalizeSceneObject(o as SceneObject));
      sanitizeToolSceneObjects(objs);
      return objs;
    })(),
  );
  const connections = ref<SceneConnection[]>(
    (() => {
      const objs = (persisted?.sceneObjects ?? []).map((o) => normalizeSceneObject(o as SceneObject));
      sanitizeToolSceneObjects(objs);
      const conns = (persisted?.connections ?? []).map((c) => normalizeConnection(c as SceneConnection));
      sanitizeToolConnections(objs, conns);
      return conns;
    })(),
  );
  const logicRules = ref<LogicRule[]>(
    persisted?.logicRules ?? JSON.parse(JSON.stringify(DEFAULT_LOGIC_RULES)),
  );
  const exportedFiles = ref<ExportedFileRecord[]>(persisted?.exportedFiles ?? []);
  const compressionResults = ref<CompressionResultRecord[]>(persisted?.compressionResults ?? []);
  const uploadValidationResults = ref<UploadValidationRecord[]>(
    persisted?.uploadValidationResults ?? [],
  );
  const selectedObjectId = ref<string | null>(persisted?.selectedObjectId ?? null);
  const editorMode = ref<EditorMode>(persisted?.editorMode ?? 'auto');
  const iframeAvailable = ref(persisted?.iframeAvailable ?? false);
  const lastGlbExport = ref<ExportGlbResult | null>(persisted?.lastGlbExport ?? null);
  const wiringFlags = ref<WiringFlags>(persisted?.wiringFlags ?? defaultWiringFlags());
  const sceneValidated = ref(persisted?.sceneValidated ?? false);
  const lastLoadTimeMs = ref(persisted?.lastLoadTimeMs ?? 0);
  const lastCompletenessPercent = ref(persisted?.lastCompletenessPercent ?? 0);
  const gridSnapEnabled = ref(persisted?.gridSnapEnabled ?? true);
  const connectMode = ref(false);
  const connectDraft = ref<ConnectDraft | null>(null);
  const lastOpMs = ref(0);
  const lastOpLabel = ref('');
  const lastExportedSceneJson = ref('');
  const busy = ref(false);

  const adapter = getThreeEditorAdapter();

  function refreshSceneToolsAndLogic() {
    syncThreeToolRegistry(sceneObjects.value);
    logicRules.value = ensureToolLogicRules(
      logicRules.value,
      sceneObjects.value.map((o) => getDeviceTypeForSceneObject(o)),
    );
  }

  refreshSceneToolsAndLogic();

  const threeLogs = computed(() => {
    const demo = useDemoStore();
    return demo.logs.filter((l) => l.module.includes('3D')).slice(0, 12);
  });

  const hasCategory = (cat: ThreeObjectCategory) =>
    sceneObjects.value.some((o) => o.category === cat);

  const hasCustomModel = computed(() => sceneObjects.value.some((o) => o.isCustom));

  const latestSceneJson = computed(() =>
    exportedFiles.value.find((f) => f.fileType === 'scene-json'),
  );
  const latestOriginalGlb = computed(() =>
    exportedFiles.value.find((f) => f.fileType === 'glb-raw'),
  );
  const latestCompressedGlb = computed(() =>
    exportedFiles.value.find((f) => f.fileType === 'glb-compressed'),
  );
  const latestCompression = computed(() => compressionResults.value[0] ?? null);

  const loadTimeSec = computed(() =>
    lastLoadTimeMs.value > 0 ? formatLoadTimeSec(lastLoadTimeMs.value) : '—',
  );
  const loadTimeOk = computed(() => lastLoadTimeMs.value > 0 && lastLoadTimeMs.value <= 5000);
  const completenessOk = computed(() => lastCompletenessPercent.value >= 95);

  /** 导出文件核验表（供 3D 页与 ReportCenter 复用） */
  const exportVerifyRows = computed(() => [
    {
      key: 'scene-json',
      item: 'scene.json',
      generated: !!latestSceneJson.value,
      fileName: latestSceneJson.value?.fileName ?? '—',
      generatedAt: latestSceneJson.value?.timestamp ?? null,
      fileSize: latestSceneJson.value ? formatBytes(latestSceneJson.value.fileSizeBytes) : '—',
      extra: '—',
      statusOk: !!latestSceneJson.value,
    },
    {
      key: 'glb-raw',
      item: '原始 GLB',
      generated: !!latestOriginalGlb.value,
      fileName: latestOriginalGlb.value?.fileName ?? '—',
      generatedAt: latestOriginalGlb.value?.timestamp ?? null,
      fileSize: latestOriginalGlb.value ? formatBytes(latestOriginalGlb.value.fileSizeBytes) : '—',
      extra: 'glTF 2.0 · 含设备与连线',
      statusOk: !!latestOriginalGlb.value,
    },
    {
      key: 'glb-compressed',
      item: '压缩 GLB',
      generated: !!latestCompressedGlb.value,
      fileName: latestCompressedGlb.value?.fileName ?? '—',
      generatedAt: latestCompressedGlb.value?.timestamp ?? null,
      fileSize: latestCompressedGlb.value ? formatBytes(latestCompressedGlb.value.fileSizeBytes) : '—',
      extra: latestCompression.value
        ? `压缩比 ${latestCompression.value.ratioPercent}%${latestCompression.value.ratioOk ? '（达标 ≤80%）' : ''}`
        : '—',
      statusOk: !!latestCompression.value?.ratioOk,
    },
    {
      key: 'load-time',
      item: '浏览器加载耗时',
      generated: lastLoadTimeMs.value > 0,
      fileName: '—',
      generatedAt: null,
      fileSize: loadTimeSec.value !== '—' ? `${loadTimeSec.value} 秒` : '—',
      extra: loadTimeOk.value ? '≤ 5 秒（达标）' : lastLoadTimeMs.value > 0 ? '> 5 秒' : '—',
      statusOk: loadTimeOk.value,
    },
    {
      key: 'completeness',
      item: '场景完整性',
      generated: lastCompletenessPercent.value > 0,
      fileName: '—',
      generatedAt: null,
      fileSize: lastCompletenessPercent.value > 0 ? `${lastCompletenessPercent.value}%` : '—',
      extra: completenessOk.value ? '≥ 95%（达标）' : lastCompletenessPercent.value > 0 ? '< 95%' : '—',
      statusOk: completenessOk.value,
    },
  ]);

  function persist() {
    const state: PersistedThreeState = {
      sceneObjects: sceneObjects.value,
      connections: connections.value,
      logicRules: logicRules.value,
      exportedFiles: exportedFiles.value,
      compressionResults: compressionResults.value,
      uploadValidationResults: uploadValidationResults.value,
      selectedObjectId: selectedObjectId.value,
      editorMode: editorMode.value,
      iframeAvailable: iframeAvailable.value,
      lastGlbExport: lastGlbExport.value,
      wiringFlags: wiringFlags.value,
      sceneValidated: sceneValidated.value,
      lastLoadTimeMs: lastLoadTimeMs.value,
      lastCompletenessPercent: lastCompletenessPercent.value,
      gridSnapEnabled: gridSnapEnabled.value,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    adapter.saveSceneState(state);
  }

  function log3d(action: string, message: string, status: 'success' | 'warning' | 'info' = 'success') {
    useDemoStore().addLog(action, '3D 编辑器', message, status);
  }

  async function withOpTiming<T>(label: string, fn: () => Promise<T>): Promise<T> {
    const start = performance.now();
    try {
      return await fn();
    } finally {
      lastOpMs.value = Math.round(performance.now() - start);
      lastOpLabel.value = label;
    }
  }

  function snapScalar(v: number, step = GRID_SNAP_SIZE): number {
    return Math.round(v / step) * step;
  }

  function snapPosition(pos: { x: number; y: number; z: number }) {
    if (!gridSnapEnabled.value) return pos;
    return {
      x: snapScalar(pos.x),
      y: snapScalar(pos.y),
      z: snapScalar(pos.z),
    };
  }

  function toggleGridSnap(enabled?: boolean) {
    gridSnapEnabled.value = enabled ?? !gridSnapEnabled.value;
    persist();
    log3d('网格吸附', gridSnapEnabled.value ? `已开启（步长 ${GRID_SNAP_SIZE}m）` : '已关闭', 'info');
  }

  function setConnectMode(on: boolean) {
    connectMode.value = on;
    connectDraft.value = null;
    log3d('连线模式', on ? '已开启：点击端子或设备完成连线' : '已关闭', 'info');
  }

  function pickConnectEndpoint(objectId: string, portId?: string) {
    const obj = sceneObjects.value.find((o) => o.id === objectId);
    if (!obj) return;

    const isTool = isSceneToolObject(obj);

    if (!connectDraft.value) {
      if (isTool) {
        connectDraft.value = { objectId, portId: '' };
        log3d('连线', `已选 ${obj.name}，请点击目标设备`, 'info');
      } else if (portId) {
        connectDraft.value = { objectId, portId };
        log3d('连线', '已选起始端子，请点击目标端子', 'info');
      } else {
        log3d('连线', '请点击设备端子开始连线', 'warning');
      }
      return;
    }

    const from = connectDraft.value;
    connectDraft.value = null;
    if (from.objectId === objectId && (from.portId === (portId ?? '') || !portId)) return;

    const fromObj = sceneObjects.value.find((o) => o.id === from.objectId);
    if (!fromObj) return;

    const wireType = 'network';
    if (isSceneToolObject(fromObj) || isTool) {
      addConnection(from.objectId, objectId, wireType, '', '', 'direct');
    } else if (from.portId && portId) {
      addConnection(from.objectId, objectId, wireType, from.portId, portId);
    } else {
      log3d('连线', '设备连线需选择起始与目标端子', 'warning');
    }
  }

  function checkScores() {
    const demo = useDemoStore();
    const flags = wiringFlags.value;

    const hasJson = exportedFiles.value.some((f) => f.fileType === 'scene-json');
    const hasGlb = exportedFiles.value.some((f) => f.fileType === 'glb-raw');
    const sceneBuildOk =
      hasCategory('security') &&
      hasCategory('rack') &&
      hasCategory('auxiliary') &&
      hasJson &&
      hasGlb &&
      sceneValidated.value &&
      lastLoadTimeMs.value <= 5000 &&
      (flags.sceneManipulated || sceneObjects.value.some((o) => o.transformEdited));

    if (sceneBuildOk) {
      demo.completeScoreItem(
        '3d-scene-build-export',
        `三类对象齐全，scene.json + GLB 已导出，加载 ${lastLoadTimeMs.value}ms，场景验证通过`,
      );
    }

    const lastCompress = compressionResults.value[0];
    if (
      lastCompress &&
      lastCompress.ratioOk &&
      exportedFiles.value.some((f) => f.fileType === 'glb-raw')
    ) {
      demo.completeScoreItem(
        '3d-model-compress',
        `压缩比 ${lastCompress.ratioPercent}%，${lastCompress.qualityChecks.join('、')}`,
      );
    }

    const hasPortConnection = connections.value.some(
      (c) => c.fromPortId && c.toPortId && c.valid,
    );
    const wiringOk =
      flags.logicConfigured &&
      flags.terminalConfigured &&
      flags.connectionAdded &&
      flags.connectionModified &&
      flags.connectionDeleted &&
      flags.cableTrayConfigured &&
      flags.stateRestored &&
      flags.portConnectionAdded &&
      hasPortConnection;

    if (wiringOk) {
      demo.completeScoreItem(
        '3d-logic-wiring',
        '线型逻辑、端子规则、连线增删改、线槽归置均已配置，localStorage 可恢复',
      );
    }

    const lastUpload = uploadValidationResults.value[0];
    if (
      wiringFlags.value.customModelImported &&
      hasCustomModel.value &&
      lastUpload &&
      lastUpload.trainingLoadOk &&
      lastUpload.completenessPercent >= 95 &&
      lastUpload.loadVerified &&
      lastUpload.issues.length === 0 &&
      wiringFlags.value.trainingLoadVerified
    ) {
      demo.completeScoreItem(
        '3d-custom-import-upload',
        `自定义模型已导入，后台上传验证完整性 ${lastUpload.completenessPercent}%，实训界面加载 ${lastUpload.loadTimeMs}ms，无缺失/错位/悬浮/穿透`,
      );
    }
  }

  async function addModelByTemplate(templateId: string) {
    return withOpTiming('添加模型', async () => {
      busy.value = true;
      try {
        const manifest = findManifest(templateId);
        const manifestId = manifest?.id ?? templateId;
        const offset = sceneObjects.value.length * 1.2;
        const rack = sceneObjects.value.find((o) => o.category === 'rack');
        const pos = rack
          ? { x: rack.position.x + offset - 2, y: rack.position.y + 0.9, z: rack.position.z }
          : { x: offset - 2, y: 0, z: 0 };
        return await addModelAtPosition(
          manifestId,
          manifest?.legacyTemplateId ?? templateId,
          pos,
        );
      } finally {
        busy.value = false;
      }
    });
  }

  async function addModelAtPosition(
    manifestId: string,
    templateId: string,
    position: { x: number; y: number; z: number },
  ) {
    const manifest = findManifest(manifestId);
    const snapped = snapPosition(position);
    const obj = await adapter.addModel(templateId, snapped);
    const sceneObj = normalizeSceneObject({
      ...obj,
      manifestId,
      templateId,
      position: snapped,
      rotation: { x: 0, y: 0, z: 0 },
      scale: manifest?.defaultScale ?? obj.scale,
      ports: clonePorts(manifestId),
      modelSource: 'procedural',
      transformEdited: true,
      createdAt: new Date().toISOString(),
    });
    sceneObjects.value.push(sceneObj);
    selectedObjectId.value = sceneObj.id;
    wiringFlags.value.sceneManipulated = true;
    log3d('添加模型', `已添加 ${sceneObj.name}（${manifest?.category ?? '设备'}）`);
    persist();
    checkScores();
    return sceneObj;
  }

  async function importExternalModel(file: File) {
    if (!/\.(glb|gltf)$/i.test(file.name)) {
      log3d('导入外部模型', '仅支持 .glb / .gltf 文件', 'warning');
      return null;
    }

    busy.value = true;
    const customAssetUrl = URL.createObjectURL(file);
    try {
      const { group } = await loadGlbFromUrl(customAssetUrl);
      const fitScale = computeCustomModelFitScale(group);
      const groundY = computeCustomModelGroundY(group, fitScale);

      const obj = await adapter.importCustomModel(file.name, file.size);
      const recognized = recognizeToolFromFileName(file.name);
      const sceneObj = normalizeSceneObject({
        ...obj,
        manifestId: recognized ? `tool-${recognized.id}` : 'custom-import',
        name: recognized?.name ?? obj.name,
        category: recognized ? 'custom' : obj.category,
        deviceType: recognized?.deviceType,
        recognizedToolId: recognized?.id,
        position: { x: 0, y: groundY, z: 0 },
        rotation: { x: 0, y: 0, z: 0 },
        scale: { x: fitScale, y: fitScale, z: fitScale },
        ports: [],
        modelSource: 'glb',
        transformEdited: true,
        customAssetUrl,
        customFileName: file.name,
        customFileSizeBytes: file.size,
        createdAt: new Date().toISOString(),
      });

      await saveCustomModelFile(sceneObj.id, file);
      sceneObjects.value.push(sceneObj);
      selectedObjectId.value = sceneObj.id;
      wiringFlags.value.customModelImported = true;
      refreshSceneToolsAndLogic();
      log3d(
        '导入外部模型',
        recognized
          ? `已识别为「${recognized.name}」，${file.name} 已加载；连线时按模型本体中心直连，无端子/触点设置`
          : `已导入 ${file.name}（${formatBytes(file.size)}），GLB 解析成功并已加载到场景`,
        'success',
      );
      persist();
      checkScores();
      return sceneObj;
    } catch (e) {
      URL.revokeObjectURL(customAssetUrl);
      const msg = e instanceof Error ? e.message : 'GLB 加载失败';
      log3d('导入外部模型', `加载异常：${msg}`, 'warning');
      return null;
    } finally {
      busy.value = false;
    }
  }

  async function restoreCustomModelAssets() {
    for (const obj of sceneObjects.value) {
      if (!obj.isCustom || obj.customAssetUrl) continue;
      const url = await createCustomModelBlobUrl(obj.id);
      if (url) {
        obj.customAssetUrl = url;
        obj.modelSource = 'glb';
      }
    }
  }

function resolveImportedObjectPorts(
  obj: Record<string, unknown>,
  portDefinitions: Array<Record<string, unknown>> | undefined,
): ModelPortDefinition[] {
  const embedded = obj.ports as ModelPortDefinition[] | undefined;
  if (embedded?.length) {
    return embedded.map((p) => ({
      ...p,
      position: {
        x: p.position?.x ?? 0,
        y: p.position?.y ?? 0,
        z: p.position?.z ?? 0,
      },
    }));
  }
  const objId = obj.id as string;
  return (portDefinitions ?? [])
    .filter((p) => p.objectId === objId)
    .map((p) => {
      const { objectId: _oid, ...rest } = p;
      const port = rest as unknown as ModelPortDefinition;
      return {
        ...port,
        position: {
          x: port.position?.x ?? 0,
          y: port.position?.y ?? 0,
          z: port.position?.z ?? 0,
        },
      };
    });
}

  /** 导入导出的 scene.json，恢复设备/连线/规则并继续编辑 */
  async function importSceneJsonFile(file: File): Promise<{ ok: boolean; message: string }> {
    const isLikelyJson =
      /\.json$/i.test(file.name) ||
      file.type === 'application/json' ||
      file.type === 'text/json' ||
      !file.type;

    if (!isLikelyJson) {
      const msg = '请选择 scene.json 或 security-scene-*.json 文件';
      log3d('导入场景', msg, 'warning');
      return { ok: false, message: msg };
    }

    busy.value = true;
    try {
      const parsed = parseSceneJsonText(await file.text());
      if (!parsed.ok) {
        log3d('导入场景', parsed.message, 'warning');
        return { ok: false, message: parsed.message };
      }

      const data = parsed.data;

      await Promise.all(
        sceneObjects.value
          .filter((o) => o.isCustom)
          .map((o) => removeCustomModelFile(o.id).catch(() => undefined)),
      );
      revokeAllCustomAssetUrls(sceneObjects.value);

      sceneObjects.value = data.objects.map((raw) =>
        normalizeSceneObject({
          ...(raw as unknown as SceneObjectPayload & Partial<SceneObject>),
          ports: resolveImportedObjectPorts(raw, data.portDefinitions),
          createdAt: (raw.createdAt as string) ?? new Date().toISOString(),
        }),
      );

      connections.value = data.connections.map((c) =>
        normalizeConnection({
          ...(c as unknown as SceneConnection),
        }),
      );

      if (data.logicRules?.length) {
        logicRules.value = data.logicRules as LogicRule[];
      }
      if (data.terminalRules?.length || data.cableTrayRules?.length) {
        connectionRules.replaceFromLegacy({
          terminalRules: data.terminalRules as TerminalRule[],
          cableTrayRules: data.cableTrayRules as CableTrayRule[],
        });
      }

      try {
        await restoreCustomModelAssets();
      } catch {
        log3d(
          '导入 scene.json',
          '场景已恢复；自定义模型文件需在本浏览器中重新导入对应 GLB',
          'warning',
        );
      }

      selectedObjectId.value = sceneObjects.value[0]?.id ?? null;
      wiringFlags.value.stateRestored = true;
      wiringFlags.value.sceneManipulated = true;
      if (sceneObjects.value.some((o) => o.isCustom)) {
        wiringFlags.value.customModelImported = true;
      }

      refreshSceneToolsAndLogic();

      const successMsg = `已加载 ${sceneObjects.value.length} 个对象、${connections.value.length} 条连线，可继续编辑`;
      log3d('导入 scene.json', successMsg, 'success');

      try {
        persist();
      } catch {
        log3d('导入 scene.json', '场景已加载，但本地缓存写入失败（存储空间可能已满）', 'warning');
      }

      checkScores();
      return { ok: true, message: successMsg };
    } catch (e) {
      const msg = e instanceof Error ? e.message : '场景导入异常';
      log3d('导入场景', msg, 'warning');
      return { ok: false, message: msg };
    } finally {
      busy.value = false;
    }
  }

  function configureLogicRule(id: string, patch: Partial<LogicRule>) {
    const rule = logicRules.value.find((r) => r.id === id);
    if (!rule) return;
    Object.assign(rule, patch);
    wiringFlags.value.logicConfigured = true;
    log3d('配置逻辑规则', `线型仿真：${rule.name} → ${rule.behavior}`);
    persist();
    checkScores();
  }

  function configureTerminalRule(id: string, allowed: boolean) {
    const rule = connectionRules.configureTerminalRule(id, allowed);
    if (!rule) return;
    wiringFlags.value.terminalConfigured = true;
    log3d('配置端子规则', `${rule.note}：${allowed ? '允许' : '禁止'}`);
    persist();
    checkScores();
  }

  function addTerminalRule(input: {
    fromDeviceType: string;
    fromPortType: string;
    toDeviceType: string;
    toPortType: string;
    cableType: string;
    allowed?: boolean;
  }) {
    const result = connectionRules.addTerminalRule(input);
    if (!result.rule) {
      log3d('添加端子规则', result.message, 'warning');
      return null;
    }
    wiringFlags.value.terminalConfigured = true;
    log3d('添加端子规则', `${result.message}（${result.rule.allowed ? '允许' : '禁止'}）`, 'success');
    persist();
    checkScores();
    return result.rule;
  }

  function removeTerminalRule(id: string) {
    const rule = connectionRules.removeTerminalRule(id);
    if (rule) {
      log3d('删除端子规则', rule.note);
      persist();
      checkScores();
    }
  }

  function addCableTrayRule(input: {
    fromDeviceType: string;
    toDeviceType: string;
    cableType: string;
    routing: string;
    capacity?: number;
    name?: string;
  }) {
    const rule = connectionRules.addCableTrayRule(input);
    wiringFlags.value.cableTrayConfigured = true;
    log3d('添加线槽规则', `${rule.name}：${rule.routing}`, 'success');
    persist();
    checkScores();
    return rule;
  }

  function removeCableTrayRule(id: string) {
    const rule = connectionRules.removeCableTrayRule(id);
    if (rule) {
      log3d('删除线槽规则', rule.name);
      persist();
      checkScores();
    }
  }

  function configureCableTray(id: string, patch: Partial<CableTrayRule>) {
    const rule = connectionRules.configureCableTray(id, patch);
    if (!rule) return;
    wiringFlags.value.cableTrayConfigured = true;
    log3d('线槽归置模拟', `${rule.name}：${rule.routing}，容量 ${rule.capacity}`);
    persist();
    checkScores();
  }

  function addConnection(
    fromId: string,
    toId: string,
    wireType: string,
    fromPortId?: string,
    toPortId?: string,
    pathMode: 'direct' | 'tray' = 'direct',
  ) {
    if (fromId === toId) {
      return { conn: null, message: '不能连接同一设备' };
    }
    const from = sceneObjects.value.find((o) => o.id === fromId);
    const to = sceneObjects.value.find((o) => o.id === toId);
    if (!from || !to) {
      return { conn: null, message: '请选择起始与目标设备' };
    }

    const fromDeviceType = getDeviceTypeForSceneObject(from);
    const toDeviceType = getDeviceTypeForSceneObject(to);
    const fromIsTool = isToolDeviceType(fromDeviceType);
    const toIsTool = isToolDeviceType(toDeviceType);

    if (fromIsTool || toIsTool) {
      const trayValidation = validateCableTrayPath(
        fromDeviceType,
        toDeviceType,
        wireType,
        pathMode,
        cableTrayRules.value,
        { sceneHasTray: sceneHasCableTray(sceneObjects.value) },
      );
      if (!trayValidation.valid) {
        log3d('添加连线', trayValidation.message, 'warning');
        return { conn: null, message: trayValidation.message };
      }
      const conn: SceneConnection = {
        id: genId('conn'),
        fromId,
        toId,
        fromObjectId: fromId,
        toObjectId: toId,
        fromPortId: '',
        toPortId: '',
        wireType,
        cableType: wireType,
        pathMode,
        valid: true,
        label: `${from.name} → ${to.name}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      connections.value.push(conn);
      wiringFlags.value.connectionAdded = true;
      const message = `工具直连：${from.name} → ${to.name}；${trayValidation.message}`;
      log3d('添加连线', message, 'success');
      persist();
      checkScores();
      return { conn, message };
    }

    const fromPort = from.ports.find((p) => p.id === fromPortId);
    const toPort = to.ports.find((p) => p.id === toPortId);
    if (!fromPort || !toPort) {
      return { conn: null, message: '请选择起始与目标接口' };
    }

    const fromDeviceTypeResolved = fromDeviceType;
    const toDeviceTypeResolved = toDeviceType;

    const portValidation = validatePortConnectionWithRules(
      fromDeviceTypeResolved,
      toDeviceTypeResolved,
      fromPort,
      toPort,
      wireType,
      terminalRules.value,
    );
    const trayValidation = validateCableTrayPath(
      fromDeviceType,
      toDeviceType,
      wireType,
      pathMode,
      cableTrayRules.value,
      { sceneHasTray: sceneHasCableTray(sceneObjects.value) },
    );
    const validation = {
      valid: portValidation.valid && trayValidation.valid,
      message: portValidation.valid
        ? `${portValidation.message}；${trayValidation.message}`
        : portValidation.message,
    };

    if (!validation.valid) {
      log3d('添加连线', validation.message, 'warning');
      return { conn: null, message: validation.message };
    }

    const conn: SceneConnection = {
      id: genId('conn'),
      fromId,
      toId,
      fromObjectId: fromId,
      toObjectId: toId,
      fromPortId: fromPortId ?? '',
      toPortId: toPortId ?? '',
      wireType,
      cableType: wireType,
      pathMode,
      valid: true,
      label: `${from.name}[${fromPort.label}] → ${to.name}[${toPort.label}]`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    connections.value.push(conn);
    wiringFlags.value.connectionAdded = true;
    wiringFlags.value.portConnectionAdded = true;
    log3d('添加连线', validation.message, 'success');
    persist();
    checkScores();
    return { conn, message: validation.message };
  }

  function modifyConnection(id: string, wireType: string) {
    const conn = connections.value.find((c) => c.id === id);
    if (!conn) return;

    const from = sceneObjects.value.find((o) => o.id === conn.fromId);
    const to = sceneObjects.value.find((o) => o.id === conn.toId);
    if (!from || !to) return;

    const fromDeviceType = getDeviceTypeForSceneObject(from);
    const toDeviceType = getDeviceTypeForSceneObject(to);
    const fromIsTool = isToolDeviceType(fromDeviceType);
    const toIsTool = isToolDeviceType(toDeviceType);

    if (fromIsTool || toIsTool) {
      const trayValidation = validateCableTrayPath(
        fromDeviceType,
        toDeviceType,
        wireType,
        conn.pathMode ?? 'direct',
        cableTrayRules.value,
        { sceneHasTray: sceneHasCableTray(sceneObjects.value) },
      );
      if (!trayValidation.valid) {
        connections.value = connections.value.filter((c) => c.id !== id);
        log3d('修改连线', trayValidation.message, 'warning');
        persist();
        return;
      }
      conn.wireType = wireType;
      conn.cableType = wireType;
      conn.valid = true;
      conn.label = `${from.name} → ${to.name}`;
      conn.updatedAt = new Date().toISOString();
      wiringFlags.value.connectionModified = true;
      log3d('修改连线', `${conn.label} 线型改为 ${wireType}`);
      persist();
      checkScores();
      return;
    }

    const fromPort = from.ports.find((p) => p.id === conn.fromPortId);
    const toPort = to.ports.find((p) => p.id === conn.toPortId);

    const portValidation = validatePortConnectionWithRules(
      fromDeviceType,
      toDeviceType,
      fromPort,
      toPort,
      wireType,
      terminalRules.value,
    );
    const trayValidation = validateCableTrayPath(
      fromDeviceType,
      toDeviceType,
      wireType,
      conn.pathMode ?? 'direct',
      cableTrayRules.value,
      { sceneHasTray: sceneHasCableTray(sceneObjects.value) },
    );
    if (!portValidation.valid || !trayValidation.valid) {
      connections.value = connections.value.filter((c) => c.id !== id);
      log3d(
        '修改连线',
        portValidation.valid ? trayValidation.message : portValidation.message,
        'warning',
      );
      persist();
      return;
    }

    conn.wireType = wireType;
    conn.cableType = wireType;
    conn.valid = true;
    conn.label = `${from.name}[${fromPort?.label}] → ${to.name}[${toPort?.label}]`;
    conn.updatedAt = new Date().toISOString();
    wiringFlags.value.connectionModified = true;
    log3d('修改连线', `${conn.label} 线型改为 ${wireType}`);
    persist();
    checkScores();
  }

  function deleteConnection(id: string) {
    const conn = connections.value.find((c) => c.id === id);
    connections.value = connections.value.filter((c) => c.id !== id);
    if (conn) {
      wiringFlags.value.connectionDeleted = true;
      log3d('删除连线', `已删除 ${conn.label}`);
    }
    persist();
    checkScores();
  }

  async function exportSceneJson() {
    if (!sceneObjects.value.length) {
      const msg = '场景中尚无设备，请先添加模型再导出 scene.json';
      log3d('导出 scene.json', msg, 'warning');
      return null;
    }
    return withOpTiming('导出 scene.json', async () => {
      busy.value = true;
      const payloads = toPayload(sceneObjects.value);
      const validation = await adapter.validateScene(payloads, connections.value);
      sceneValidated.value = validation.passed;
      lastLoadTimeMs.value = validation.loadTimeMs;
      lastCompletenessPercent.value = validation.completenessPercent;

      const result = await adapter.exportSceneJson({
        objects: payloads,
        connections: connections.value,
        logicRules: logicRules.value,
        terminalRules: terminalRules.value,
        cableTrayRules: cableTrayRules.value,
        validationResult: validation,
      });

      lastExportedSceneJson.value = result.json;

      const rec: ExportedFileRecord = {
        id: genId('exp'),
        fileName: result.fileName,
        fileType: 'scene-json',
        fileSizeBytes: result.blob.size,
        detail: `${result.objectCount} 个对象，完整性 ${validation.completenessPercent}%，加载 ${validation.loadTimeMs}ms`,
        timestamp: new Date().toISOString(),
      };
      exportedFiles.value.unshift(rec);
      useDemoStore().registerExport(
        'three-editor',
        'scene.json',
        result.fileName,
        rec.detail,
      );
      downloadBlob(result.blob, result.fileName);
      busy.value = false;
      log3d(
        '导出 scene.json',
        `${result.fileName}，${validation.message}`,
        validation.passed ? 'success' : 'warning',
      );
      persist();
      wiringFlags.value.stateRestored = true;
      checkScores();
      return result;
    });
  }

  async function exportGlb() {
    return withOpTiming('导出 GLB', async () => {
      busy.value = true;
      const exportConns = toConnectionExportPayload(connections.value);
      const result = await adapter.exportGlb(toExportPayload(sceneObjects.value), exportConns);
      const actualSize = result.blob.size;
      const normalized: ExportGlbResult = { ...result, fileSizeBytes: actualSize };
      lastGlbExport.value = normalized;
      const wireNote =
        exportConns.length > 0 ? `，含 ${exportConns.length} 条连线网格` : '，无连线';
      const rec: ExportedFileRecord = {
        id: genId('exp'),
        fileName: result.fileName,
        fileType: 'glb-raw',
        fileSizeBytes: actualSize,
        detail: `GLB ${formatBytes(actualSize)}，glTF 2.0${wireNote}，浏览器加载 ${result.loadTimeMs}ms`,
        timestamp: new Date().toISOString(),
      };
      exportedFiles.value.unshift(rec);
      useDemoStore().registerExport('three-editor', 'GLB', result.fileName, rec.detail);
      downloadBlob(result.blob, result.fileName);
      busy.value = false;
      log3d(
        '导出 GLB',
        `${rec.detail}；连线完整拓扑另见 scene.json；可用 /glb-viewer.html 预览`,
      );
      persist();
      checkScores();
      return result;
    });
  }

  async function compressGlb() {
    if (!lastGlbExport.value) {
      log3d('压缩 GLB', '请先导出原始 GLB', 'warning');
      return null;
    }
    return withOpTiming('压缩 GLB', async () => {
      busy.value = true;
      try {
        const result = await adapter.compressGlb(
          lastGlbExport.value!,
          toExportPayload(sceneObjects.value),
          toConnectionExportPayload(connections.value),
        );
        const actualSize = result.blob.size;
        const rec: ExportedFileRecord = {
          id: genId('exp'),
          fileName: result.compressedFileName,
          fileType: 'glb-compressed',
          fileSizeBytes: actualSize,
          detail: `压缩 GLB ${formatBytes(actualSize)}，压缩比 ${result.ratioPercent}%${result.ratioOk ? '，达标' : '，未达标'}，${result.qualityChecks.join('、')}`,
          timestamp: new Date().toISOString(),
        };
        exportedFiles.value.unshift(rec);
        compressionResults.value.unshift({
          id: genId('cmp'),
          sourceFileName: result.sourceFileName,
          compressedFileName: result.compressedFileName,
          originalSizeBytes: result.originalSizeBytes,
          compressedSizeBytes: actualSize,
          ratioPercent: result.ratioPercent,
          ratioOk: result.ratioOk,
          qualityChecks: result.qualityChecks,
          timestamp: new Date().toISOString(),
        });
        useDemoStore().registerExport('three-editor', 'GLB压缩', result.compressedFileName, rec.detail);
        downloadBlob(result.blob, result.compressedFileName);
        log3d(
          '压缩 GLB',
          result.ratioOk
            ? `${rec.detail}；可用 glb-viewer.html 预览核验`
            : `${rec.detail}；请检查场景后重新导出再压缩`,
          result.ratioOk ? 'success' : 'warning',
        );
        persist();
        checkScores();
        return result;
      } catch (e) {
        log3d('压缩 GLB', e instanceof Error ? e.message : '压缩失败', 'warning');
        return null;
      } finally {
        busy.value = false;
      }
    });
  }

  async function uploadForValidation() {
    if (!hasCustomModel.value) {
      log3d('上传后台验证', '请先导入外部自定义模型', 'warning');
      return null;
    }
    if (!wiringFlags.value.customModelImported) {
      log3d('上传后台验证', '自定义模型尚未成功加载，请重新导入 GLB', 'warning');
      return null;
    }

    const sceneJson = exportedFiles.value.find((f) => f.fileType === 'scene-json');
    const glbRec =
      exportedFiles.value.find((f) => f.fileType === 'glb-compressed') ??
      exportedFiles.value.find((f) => f.fileType === 'glb-raw');
    if (!sceneJson) {
      log3d('上传后台验证', '请先导出 scene.json', 'warning');
      return null;
    }
    if (!glbRec) {
      log3d('上传后台验证', '请先导出 GLB', 'warning');
      return null;
    }

    busy.value = true;
    try {
      return await withOpTiming('上传验证', async () => {
      const exportConns = toConnectionExportPayload(connections.value);
      const payload = toExportPayload(sceneObjects.value);
      let blob: Blob;
      if (glbRec.fileType === 'glb-compressed' && lastGlbExport.value) {
        const compressed = await exportObjectsToCompressedGlb(
          payload,
          lastGlbExport.value.fileSizeBytes,
          exportConns,
        );
        blob = compressed.blob;
      } else {
        ({ blob } = await exportObjectsToGlb(payload, exportConns));
      }
      const sceneJsonText =
        lastExportedSceneJson.value ||
        (await adapter.exportSceneJson({
          objects: toPayload(sceneObjects.value),
          connections: connections.value,
          logicRules: logicRules.value,
          terminalRules: terminalRules.value,
          cableTrayRules: cableTrayRules.value,
          validationResult: {
            passed: sceneValidated.value,
            completenessPercent: lastCompletenessPercent.value,
            loadTimeMs: lastLoadTimeMs.value,
            checks: [],
            message: '',
          },
        })).json;

      const result = await adapter.uploadScene({
        fileName: glbRec.fileName,
        objects: toPayload(sceneObjects.value),
        glbBlob: blob,
        sceneJsonFileName: sceneJson.fileName,
        sceneJson: sceneJsonText,
      });

      uploadValidationResults.value.unshift({
        id: genId('upl'),
        fileName: glbRec.fileName,
        completenessPercent: result.completenessPercent,
        loadVerified: result.loadVerified,
        trainingLoadOk: result.trainingLoadOk,
        loadTimeMs: result.loadTimeMs,
        issues: result.issues,
        checks: result.checks,
        message: result.message,
        trainingUrl: result.trainingUrl,
        timestamp: new Date().toISOString(),
      });
      lastCompletenessPercent.value = Math.max(
        lastCompletenessPercent.value,
        result.completenessPercent,
      );
      wiringFlags.value.trainingLoadVerified = result.trainingLoadOk;
      log3d('上传后台验证', result.message, result.success ? 'success' : 'warning');
      persist();
      checkScores();
      return result;
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : '上传验证失败';
      log3d('上传后台验证', msg, 'warning');
      return null;
    } finally {
      busy.value = false;
    }
  }

  async function restoreFromStorage() {
    const state = (await adapter.restoreSceneState()) as PersistedThreeState | null;
    if (!state) {
      log3d('恢复场景配置', '未找到已保存的配置', 'warning');
      return false;
    }
    sceneObjects.value = (state.sceneObjects ?? []).map((o) => normalizeSceneObject(o as SceneObject));
    connections.value = (state.connections ?? []).map((c) => normalizeConnection(c as SceneConnection));
    logicRules.value = state.logicRules ?? logicRules.value;
    if (state.terminalRules?.length || state.cableTrayRules?.length) {
      connectionRules.replaceFromLegacy({
        terminalRules: state.terminalRules,
        cableTrayRules: state.cableTrayRules,
      });
    }
    exportedFiles.value = state.exportedFiles ?? [];
    compressionResults.value = state.compressionResults ?? [];
    uploadValidationResults.value = state.uploadValidationResults ?? [];
    wiringFlags.value = { ...state.wiringFlags, stateRestored: true };
    sceneValidated.value = state.sceneValidated ?? false;
    lastLoadTimeMs.value = state.lastLoadTimeMs ?? 0;
    lastCompletenessPercent.value = state.lastCompletenessPercent ?? 0;
    lastGlbExport.value = state.lastGlbExport ?? null;
    refreshSceneToolsAndLogic();
    log3d('恢复场景配置', `已恢复 ${sceneObjects.value.length} 个对象、${connections.value.length} 条连线`);
    persist();
    checkScores();
    return true;
  }

  function setEditorMode(mode: EditorMode) {
    editorMode.value = mode;
    persist();
  }

  function setIframeAvailable(available: boolean) {
    iframeAvailable.value = available;
    if (!available && editorMode.value === 'iframe') {
      editorMode.value = 'fallback';
    }
    persist();
  }

  function updateObjectTransform(
    id: string,
    patch: Partial<Pick<SceneObject, 'position' | 'rotation' | 'scale'>>,
  ) {
    const obj = sceneObjects.value.find((o) => o.id === id);
    if (!obj) return;
    if (patch.position) {
      obj.position = snapPosition({ ...patch.position });
    }
    if (patch.rotation) obj.rotation = { ...patch.rotation };
    if (patch.scale) obj.scale = { ...patch.scale };
    obj.transformEdited = true;
    wiringFlags.value.sceneManipulated = true;
    persist();
    checkScores();
  }

  function setObjectModelSource(id: string, source: 'glb' | 'procedural') {
    const obj = sceneObjects.value.find((o) => o.id === id);
    if (obj) {
      obj.modelSource = source;
      persist();
    }
  }

  function deleteSelectedObject() {
    const id = selectedObjectId.value;
    if (!id) return;
    const target = sceneObjects.value.find((o) => o.id === id);
    revokeCustomAssetUrl(target);
    if (target?.isCustom) {
      void removeCustomModelFile(id);
    }
    sceneObjects.value = sceneObjects.value.filter((o) => o.id !== id);
    connections.value = connections.value.filter((c) => c.fromId !== id && c.toId !== id);
    selectedObjectId.value = null;
    refreshSceneToolsAndLogic();
    log3d('删除对象', `已删除对象 ${id}`);
    persist();
    checkScores();
  }

  function duplicateSelectedObject() {
    const src = sceneObjects.value.find((o) => o.id === selectedObjectId.value);
    if (!src) return null;
    const copy = normalizeSceneObject({
      ...src,
      id: genId('obj'),
      position: { x: src.position.x + 0.8, y: src.position.y, z: src.position.z + 0.5 },
      transformEdited: true,
      createdAt: new Date().toISOString(),
    });
    sceneObjects.value.push(copy);
    selectedObjectId.value = copy.id;
    refreshSceneToolsAndLogic();
    wiringFlags.value.sceneManipulated = true;
    log3d('复制对象', `已复制 ${src.name}`);
    persist();
    checkScores();
    return copy;
  }

  function alignSelectedToGround() {
    const obj = sceneObjects.value.find((o) => o.id === selectedObjectId.value);
    if (!obj || obj.category === 'rack') return;
    obj.position = snapPosition({ ...obj.position, y: 0 });
    obj.transformEdited = true;
    wiringFlags.value.sceneManipulated = true;
    log3d('贴地对齐', `${obj.name} 已贴地（Y=0）`);
    persist();
    checkScores();
  }

  function alignSelectedCenter() {
    const obj = sceneObjects.value.find((o) => o.id === selectedObjectId.value);
    const rack = sceneObjects.value.find((o) => o.category === 'rack');
    if (!obj || !rack || obj.category === 'rack') return;
    obj.position = snapPosition({
      x: rack.position.x,
      y: obj.position.y,
      z: rack.position.z,
    });
    obj.transformEdited = true;
    wiringFlags.value.sceneManipulated = true;
    log3d('居中对齐', `${obj.name} 已与 ${rack.name} 中心对齐（X/Z）`);
    persist();
    checkScores();
  }

  function alignSelectedToRack() {
    const obj = sceneObjects.value.find((o) => o.id === selectedObjectId.value);
    const rack = sceneObjects.value.find((o) => o.category === 'rack');
    if (!obj || !rack || obj.category === 'rack') return;
    obj.position = snapPosition({
      x: rack.position.x,
      y: rack.position.y + 0.9 * rack.scale.y,
      z: rack.position.z,
    });
    obj.transformEdited = true;
    wiringFlags.value.sceneManipulated = true;
    log3d('对齐台架', `${obj.name} 已对齐到 ${rack.name}`);
    persist();
    checkScores();
  }

  function selectObject(id: string | null) {
    selectedObjectId.value = id;
    persist();
  }

  function clearScene() {
    sceneObjects.value.forEach((o) => {
      if (o.isCustom) void removeCustomModelFile(o.id);
    });
    revokeAllCustomAssetUrls(sceneObjects.value);
    sceneObjects.value = [];
    connections.value = [];
    selectedObjectId.value = null;
    wiringFlags.value.customModelImported = false;
    wiringFlags.value.trainingLoadVerified = false;
    wiringFlags.value.sceneManipulated = true;
    refreshSceneToolsAndLogic();
    log3d('清空场景', '已清除场景中全部设备与连线', 'success');
    persist();
    checkScores();
  }

  function clearAll() {
    revokeAllCustomAssetUrls(sceneObjects.value);
    sceneObjects.value = [];
    connections.value = [];
    logicRules.value = JSON.parse(JSON.stringify(DEFAULT_LOGIC_RULES));
    connectionRules.resetToDefaults();
    useSceneToolRegistry().clearAll();
    exportedFiles.value = [];
    compressionResults.value = [];
    uploadValidationResults.value = [];
    selectedObjectId.value = null;
    lastGlbExport.value = null;
    wiringFlags.value = defaultWiringFlags();
    sceneValidated.value = false;
    lastLoadTimeMs.value = 0;
    lastCompletenessPercent.value = 0;
    localStorage.removeItem(STORAGE_KEY);
    persist();
  }

  function markStateRestoredOnBoot() {
    void restoreCustomModelAssets().then(() => {
      if (sceneObjects.value.some((o) => o.isCustom)) {
        wiringFlags.value.customModelImported = true;
      }
      if (hadPersistedState && sceneObjects.value.length > 0) {
        wiringFlags.value.stateRestored = true;
        refreshSceneToolsAndLogic();
        log3d('恢复场景配置', `页面加载自动恢复 ${sceneObjects.value.length} 个对象`, 'info');
        checkScores();
      }
    });
  }

  return {
    sceneObjects,
    connections,
    logicRules,
    terminalRules,
    cableTrayRules,
    exportedFiles,
    compressionResults,
    uploadValidationResults,
    selectedObjectId,
    editorMode,
    iframeAvailable,
    lastGlbExport,
    wiringFlags,
    sceneValidated,
    lastLoadTimeMs,
    lastCompletenessPercent,
    gridSnapEnabled,
    connectMode,
    connectDraft,
    lastOpMs,
    lastOpLabel,
    busy,
    threeLogs,
    hasCustomModel,
    latestSceneJson,
    latestOriginalGlb,
    latestCompressedGlb,
    latestCompression,
    loadTimeSec,
    loadTimeOk,
    completenessOk,
    exportVerifyRows,
    addModelByTemplate,
    addModelAtPosition,
    importExternalModel,
    importSceneJsonFile,
    restoreCustomModelAssets,
    configureLogicRule,
    configureTerminalRule,
    addTerminalRule,
    removeTerminalRule,
    configureCableTray,
    addCableTrayRule,
    removeCableTrayRule,
    addConnection,
    modifyConnection,
    deleteConnection,
    exportSceneJson,
    exportGlb,
    compressGlb,
    uploadForValidation,
    restoreFromStorage,
    setEditorMode,
    setIframeAvailable,
    updateObjectTransform,
    setObjectModelSource,
    deleteSelectedObject,
    duplicateSelectedObject,
    alignSelectedToRack,
    alignSelectedToGround,
    alignSelectedCenter,
    toggleGridSnap,
    setConnectMode,
    pickConnectEndpoint,
    snapPosition,
    selectObject,
    clearScene,
    clearAll,
    markStateRestoredOnBoot,
    checkScores,
    persist,
  };
});

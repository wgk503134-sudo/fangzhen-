import { defineStore, storeToRefs } from 'pinia';
import { ref, computed } from 'vue';
import type { ConnectionType, LegendStyle } from '@/data/cadDevices';
import { CAD_DEVICE_CATALOG, getDeviceSymbolType } from '@/data/cadDevices';
import { TOOL_MODEL_CATALOG, recognizeToolFromFileName, isToolDeviceType } from '@/data/toolModels';
import { DEFAULT_LOGIC_RULES } from '@/data/threeModels';
import { syncCadToolRegistry, ensureToolLogicRules } from '@/utils/sceneToolSync';
import { useSceneToolRegistry } from '@/stores/sceneToolRegistry';
import { parseCadDrawingJsonText } from '@/utils/cadDrawingImport';
import { formatBytes, downloadBlob, formatGlbTimestamp } from '@/utils/threeExport';
import { formatDimensionText } from '@/utils/cadDimension';
import { resolveCadRoutePathMode, sceneHasCableTray, buildAllCadConnectionPaths } from '@/utils/cadCableTrayRouting';
import { hitTestLineSegment, pickWireAtPoint } from '@/utils/cadHitTest';
import { normalizePickedPortType } from '@/data/cadLocalSymbolLibrary';
import {
  suggestConnectionType,
} from '@/data/cadConnectionRules';
import { useConnectionRulesStore } from '@/stores/connectionRules';
import {
  validateCadConnectionWithSharedRules,
  resolveCadConnectionParams,
} from '@/utils/sharedConnectionValidation';

export type CadTool =
  | 'select'
  | 'line'
  | 'rect'
  | 'dimension'
  | 'connect'
  | 'delete';

export interface CadLayer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  color: string;
}

export interface LineEl {
  id: string;
  type: 'line';
  layerId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface RectEl {
  id: string;
  type: 'rect';
  layerId: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DimensionEl {
  id: string;
  type: 'dimension';
  layerId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  text: string;
}

export interface DeviceEl {
  id: string;
  type: 'device';
  layerId: string;
  templateId: string;
  name: string;
  deviceType: string;
  legendStyle: LegendStyle;
  symbolType?: string;
  x: number;
  y: number;
  converted: boolean;
}

export interface ConnectionEl {
  id: string;
  type: 'connection';
  layerId: string;
  fromId: string;
  toId: string;
  connectionType: ConnectionType;
  fromPortType: string;
  toPortType: string;
  pathMode: 'direct' | 'tray';
  compliant: boolean;
  label: string;
}

export type CadElement =
  | LineEl
  | RectEl
  | DimensionEl
  | DeviceEl
  | ConnectionEl;

const STORAGE_KEY = 'sec-sim-cad-v1';

export interface CadLogicRule {
  id: string;
  name: string;
  wireType: string;
  behavior: string;
  enabled: boolean;
}

export interface CadExportedFileRecord {
  id: string;
  fileName: string;
  fileType: 'cad-drawing-json' | 'pdf' | 'svg';
  fileSizeBytes: number;
  detail: string;
  timestamp: string;
}

export interface CadWiringFlags {
  logicConfigured: boolean;
  terminalConfigured: boolean;
  cableTrayConfigured: boolean;
  stateRestored: boolean;
  drawingExported: boolean;
}

interface PersistedCadState {
  tool: CadTool;
  layers: CadLayer[];
  activeLayerId: string;
  elements: CadElement[];
  defaultConnectionType: ConnectionType;
  defaultPathMode: 'direct' | 'tray';
  logicRules: CadLogicRule[];
  exportedFiles: CadExportedFileRecord[];
  wiringFlags: CadWiringFlags;
  lastExportElementCount: number;
}

function defaultWiringFlags(): CadWiringFlags {
  return {
    logicConfigured: false,
    terminalConfigured: false,
    cableTrayConfigured: false,
    stateRestored: false,
    drawingExported: false,
  };
}

function loadPersisted(): PersistedCadState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PersistedCadState;
  } catch {
    return null;
  }
}

function genId(prefix: string) {
  idSeq += 1;
  return `${prefix}-${Date.now()}-${idSeq}`;
}

const DEFAULT_LAYERS: CadLayer[] = [
  { id: 'layer-frame', name: '图框', visible: true, locked: true, color: '#78909c' },
  { id: 'layer-device', name: '设备', visible: true, locked: false, color: '#4fc3f7' },
  { id: 'layer-wire', name: '连线', visible: true, locked: false, color: '#66bb6a' },
  { id: 'layer-dim', name: '标注', visible: true, locked: false, color: '#ffa726' },
];

let idSeq = 0;

export type CadTerminalRule = import('@/data/sharedConnectionRules').SharedTerminalRule & {
  connectionType?: ConnectionType;
};
export type CadCableTrayRule = import('@/data/sharedConnectionRules').SharedCableTrayRule & {
  connectionType?: ConnectionType;
};

export const useCadStore = defineStore('cad', () => {
  const connectionRules = useConnectionRulesStore();
  const { terminalRules, cableTrayRules } = storeToRefs(connectionRules);
  const sceneTools = useSceneToolRegistry();

  const persisted = loadPersisted();

  const tool = ref<CadTool>(persisted?.tool ?? 'select');
  const layers = ref<CadLayer[]>(persisted?.layers?.length ? persisted.layers : DEFAULT_LAYERS.map((l) => ({ ...l })));
  const activeLayerId = ref(persisted?.activeLayerId ?? 'layer-device');
  const elements = ref<CadElement[]>(
    (persisted?.elements ?? []).map((el) => {
      if (el.type !== 'device') return el;
      const dev = el as DeviceEl;
      return {
        ...dev,
        converted: true,
        symbolType: dev.symbolType ?? getDeviceSymbolType(dev.templateId),
      };
    }) as CadElement[],
  );
  const selectedIds = ref<string[]>([]);
  const connectFromId = ref<string | null>(null);
  const connectFromPort = ref<{ deviceId: string; portType: string } | null>(null);
  const clipboard = ref<CadElement[]>([]);
  const lastValidationMsg = ref('');
  const defaultConnectionType = ref<ConnectionType>(persisted?.defaultConnectionType ?? 'network');
  const defaultPathMode = ref<'direct' | 'tray'>(persisted?.defaultPathMode ?? 'direct');
  const logicRules = ref<CadLogicRule[]>(
    persisted?.logicRules ?? JSON.parse(JSON.stringify(DEFAULT_LOGIC_RULES)),
  );
  const exportedFiles = ref<CadExportedFileRecord[]>(persisted?.exportedFiles ?? []);
  const wiringFlags = ref<CadWiringFlags>(persisted?.wiringFlags ?? defaultWiringFlags());
  const lastExportElementCount = ref(persisted?.lastExportElementCount ?? 0);
  const busy = ref(false);

  function persist() {
    const state: PersistedCadState = {
      tool: tool.value,
      layers: layers.value,
      activeLayerId: activeLayerId.value,
      elements: elements.value,
      defaultConnectionType: defaultConnectionType.value,
      defaultPathMode: defaultPathMode.value,
      logicRules: logicRules.value,
      exportedFiles: exportedFiles.value,
      wiringFlags: wiringFlags.value,
      lastExportElementCount: lastExportElementCount.value,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function refreshCadToolsAndLogic() {
    syncCadToolsFromElements();
    logicRules.value = ensureToolLogicRules(
      logicRules.value,
      elements.value
        .filter((e): e is DeviceEl => e.type === 'device')
        .map((e) => e.deviceType)
        .filter((dt) => TOOL_MODEL_CATALOG.some((t) => t.deviceType === dt)),
    );
  }

  refreshCadToolsAndLogic();

  const latestDrawingJson = computed(() =>
    exportedFiles.value.find((f) => f.fileType === 'cad-drawing-json'),
  );
  const latestPdf = computed(() => exportedFiles.value.find((f) => f.fileType === 'pdf'));

  const exportVerifyRows = computed(() => [
    {
      key: 'cad-json',
      item: 'cad-drawing.json',
      generated: !!latestDrawingJson.value,
      fileName: latestDrawingJson.value?.fileName ?? '—',
      generatedAt: latestDrawingJson.value?.timestamp ?? null,
      fileSize: latestDrawingJson.value ? formatBytes(latestDrawingJson.value.fileSizeBytes) : '—',
      extra: '可二次导入编辑',
      statusOk: !!latestDrawingJson.value,
    },
    {
      key: 'pdf',
      item: 'PDF 工程图',
      generated: !!latestPdf.value,
      fileName: latestPdf.value?.fileName ?? '—',
      generatedAt: latestPdf.value?.timestamp ?? null,
      fileSize: latestPdf.value ? formatBytes(latestPdf.value.fileSizeBytes) : '—',
      extra: latestPdf.value ? `含 ${lastExportElementCount.value} 图元` : '—',
      statusOk: !!latestPdf.value && lastExportElementCount.value > 0,
    },
    {
      key: 'elements',
      item: '图元完整性',
      generated: elements.value.length > 0,
      fileName: '—',
      generatedAt: null,
      fileSize: elements.value.length > 0 ? `${elements.value.length} 个` : '—',
      extra: sceneHasCableTray(elements.value) ? '含线槽图例' : '无线槽',
      statusOk: elements.value.some((e) => e.type === 'device'),
    },
    {
      key: 'restore',
      item: '本地恢复',
      generated: wiringFlags.value.stateRestored,
      fileName: '—',
      generatedAt: null,
      fileSize: wiringFlags.value.stateRestored ? '已恢复' : '—',
      extra: 'localStorage 自动保存',
      statusOk: wiringFlags.value.stateRestored,
    },
  ]);

  const activeLayer = computed(
    () => layers.value.find((l) => l.id === activeLayerId.value) ?? layers.value[0],
  );

  function isLayerVisible(layerId: string) {
    return layers.value.find((l) => l.id === layerId)?.visible ?? true;
  }

  function isLayerLocked(layerId: string) {
    return layers.value.find((l) => l.id === layerId)?.locked ?? false;
  }

  function visibleElements() {
    return elements.value.filter((el) => isLayerVisible(el.layerId));
  }

  function addLayer(name: string) {
    const id = genId('layer');
    layers.value.push({
      id,
      name,
      visible: true,
      locked: false,
      color: '#90caf9',
    });
    activeLayerId.value = id;
    return id;
  }

  function toggleLayerVisible(id: string) {
    const layer = layers.value.find((l) => l.id === id);
    if (layer) layer.visible = !layer.visible;
  }

  function toggleLayerLock(id: string) {
    const layer = layers.value.find((l) => l.id === id);
    if (layer) layer.locked = !layer.locked;
  }

  function setActiveLayer(id: string) {
    activeLayerId.value = id;
  }

  function addLine(x1: number, y1: number, x2: number, y2: number) {
    if (isLayerLocked(activeLayerId.value)) return null;
    const el: LineEl = {
      id: genId('line'),
      type: 'line',
      layerId: activeLayerId.value,
      x1, y1, x2, y2,
    };
    elements.value.push(el);
    touchPersist();
    return el;
  }

  function touchPersist() {
    refreshCadToolsAndLogic();
    if (sceneHasCableTray(elements.value)) {
      defaultPathMode.value = 'tray';
    }
    persist();
  }

  function addRect(x: number, y: number, width: number, height: number) {
    if (isLayerLocked(activeLayerId.value)) return null;
    const el: RectEl = {
      id: genId('rect'),
      type: 'rect',
      layerId: activeLayerId.value,
      x, y, width, height,
    };
    elements.value.push(el);
    touchPersist();
    return el;
  }

  function addDimension(x1: number, y1: number, x2: number, y2: number) {
    const layerId = layers.value.find((l) => l.name === '标注')?.id ?? activeLayerId.value;
    if (isLayerLocked(layerId)) return null;
    const el: DimensionEl = {
      id: genId('dim'),
      type: 'dimension',
      layerId,
      x1, y1, x2, y2,
      text: formatDimensionText(x1, y1, x2, y2),
    };
    elements.value.push(el);
    touchPersist();
    return el;
  }

  function resolveCadTemplate(templateId: string) {
    const staticTpl = CAD_DEVICE_CATALOG.find((d) => d.id === templateId);
    if (staticTpl) return staticTpl;
    for (const tool of TOOL_MODEL_CATALOG) {
      if (tool.cadTemplate.id === templateId) return tool.cadTemplate;
    }
    return null;
  }

  function syncCadToolsFromElements() {
    const types = elements.value
      .filter((e): e is DeviceEl => e.type === 'device')
      .map((e) => e.deviceType);
    syncCadToolRegistry(types);
  }

  function addDevice(templateId: string, x: number, y: number) {
    const tpl = resolveCadTemplate(templateId);
    if (!tpl) return null;
    const layerId = layers.value.find((l) => l.name === '设备')?.id ?? 'layer-device';
    if (isLayerLocked(layerId)) return null;

    const el: DeviceEl = {
      id: genId('dev'),
      type: 'device',
      layerId,
      templateId,
      name: tpl.name,
      deviceType: tpl.type,
      legendStyle: tpl.legendStyle,
      symbolType: tpl.symbolType,
      x, y,
      converted: true,
    };
    elements.value.push(el);
    touchPersist();
    return el;
  }

  function pickConnectPort(deviceId: string, portType: string) {
    if (!connectFromPort.value) {
      connectFromPort.value = { deviceId, portType };
      connectFromId.value = deviceId;
      const dev = elements.value.find((e) => e.id === deviceId) as DeviceEl | undefined;
      return {
        ok: true as const,
        message: dev ? `已选起点端子 ${portType}（${dev.name}），请点击目标端子` : '已选起点端子',
      };
    }
    const from = connectFromPort.value;
    connectFromPort.value = null;
    connectFromId.value = null;
    connectFromPort.value = null;
    if (from.deviceId === deviceId && from.portType === portType) {
      return { ok: false as const, message: '已取消连线' };
    }
    return addConnection(
      from.deviceId,
      deviceId,
      undefined,
      normalizePickedPortType(from.portType),
      normalizePickedPortType(portType),
    );
  }

  function getDeviceCenter(dev: DeviceEl) {
    return { cx: dev.x + 24, cy: dev.y + 24 };
  }

  function addConnection(
    fromId: string,
    toId: string,
    connectionType?: ConnectionType,
    fromPortType?: string,
    toPortType?: string,
    pathMode?: 'direct' | 'tray',
  ) {
    const from = elements.value.find((e) => e.id === fromId) as DeviceEl | undefined;
    const to = elements.value.find((e) => e.id === toId) as DeviceEl | undefined;
    if (!from || !to || from.type !== 'device' || to.type !== 'device') {
      return { ok: false, message: '请选择两个设备进行连线' };
    }

    const fromIsTool = isToolDeviceType(from.deviceType);
    const toIsTool = isToolDeviceType(to.deviceType);

    if (fromIsTool || toIsTool) {
      const connType = (connectionType ?? defaultConnectionType.value ?? 'control') as ConnectionType;
      const routeMode = resolveCadRoutePathMode(
        pathMode,
        elements.value,
        defaultPathMode.value,
      );
      const layerId = layers.value.find((l) => l.name === '连线')?.id ?? 'layer-wire';
      const trayNote = routeMode === 'tray' ? '（沿线槽归置）' : '';
      const message = `工具直连：${from.name} → ${to.name}${trayNote}`;
      const el: ConnectionEl = {
        id: genId('conn'),
        type: 'connection',
        layerId,
        fromId,
        toId,
        connectionType: connType,
        fromPortType: '',
        toPortType: '',
        pathMode: routeMode,
        compliant: true,
        label: message,
      };
      elements.value.push(el);
      lastValidationMsg.value = message;
      touchPersist();
      return { ok: true as const, message, el };
    }

    const params = resolveCadConnectionParams(
      from.deviceType,
      to.deviceType,
      terminalRules.value,
      {
        connectionType,
        fromPortType,
        toPortType,
        defaultConnectionType: defaultConnectionType.value,
      },
    );

    if (!params) {
      const connType =
        connectionType ??
        suggestConnectionType(from.deviceType, to.deviceType) ??
        defaultConnectionType.value;
      const msg = `无法匹配端子：${from.deviceType} → ${to.deviceType}（${connType}）`;
      lastValidationMsg.value = msg;
      return { ok: false, message: msg };
    }

    const { cableType: connType, fromPortType: resolvedFrom, toPortType: resolvedTo } = params;
    const resolved = { fromPortType: resolvedFrom, toPortType: resolvedTo };

    const routeMode = resolveCadRoutePathMode(
      pathMode,
      elements.value,
      defaultPathMode.value,
    );
    const cableType = connType as string;
    const validation = validateCadConnectionWithSharedRules(
      from.deviceType,
      to.deviceType,
      resolved.fromPortType,
      resolved.toPortType,
      cableType,
      terminalRules.value,
      cableTrayRules.value,
      routeMode,
      { sceneHasTray: sceneHasCableTray(elements.value) },
    );
    lastValidationMsg.value = validation.message;

    if (!validation.valid) {
      return { ok: false as const, message: validation.message };
    }

    const layerId = layers.value.find((l) => l.name === '连线')?.id ?? 'layer-wire';
    const el: ConnectionEl = {
      id: genId('conn'),
      type: 'connection',
      layerId,
      fromId,
      toId,
      connectionType: connType,
      fromPortType: resolved.fromPortType,
      toPortType: resolved.toPortType,
      pathMode: routeMode,
      compliant: true,
      label: validation.message,
    };
    elements.value.push(el);
    touchPersist();

    return { ok: true as const, message: validation.message, el };
  }

  function configureLogicRule(id: string, patch: Partial<CadLogicRule>) {
    const rule = logicRules.value.find((r) => r.id === id);
    if (!rule) return;
    Object.assign(rule, patch);
    wiringFlags.value.logicConfigured = true;
    persist();
  }

  function registerToolFromFileName(fileName: string): { ok: boolean; message: string } {
    const tool = recognizeToolFromFileName(fileName);
    if (!tool) {
      return {
        ok: false,
        message: `未能从「${fileName}」识别工具类型，请使用 tool-screwdriver.glb / tool-wrench.glb 等命名`,
      };
    }
    sceneTools.register(tool, 'cad');
    refreshCadToolsAndLogic();
    persist();
    return {
      ok: true,
      message: `已识别并注册「${tool.name}」（${tool.deviceType}），规则/连线面板已加入该工具选项`,
    };
  }

  function exportDrawingJson() {
    const ts = formatGlbTimestamp();
    const scene = {
      metadata: {
        generator: 'SecuritySimCAD',
        version: '1.0.0',
        format: 'cad-drawing-json',
      },
      elements: elements.value,
      layers: layers.value,
      logicRules: logicRules.value,
      terminalRules: terminalRules.value,
      cableTrayRules: cableTrayRules.value,
      defaultConnectionType: defaultConnectionType.value,
      defaultPathMode: defaultPathMode.value,
      exportedAt: new Date().toISOString(),
    };
    const json = JSON.stringify(scene, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const fileName = `cad-drawing-${ts}.json`;
    downloadBlob(blob, fileName);
    const rec: CadExportedFileRecord = {
      id: genId('exp'),
      fileName,
      fileType: 'cad-drawing-json',
      fileSizeBytes: blob.size,
      detail: `图纸 JSON ${formatBytes(blob.size)}，${elements.value.length} 个图元`,
      timestamp: new Date().toISOString(),
    };
    exportedFiles.value.unshift(rec);
    wiringFlags.value.drawingExported = true;
    persist();
    return { fileName, blob, elementCount: elements.value.length };
  }

  async function importDrawingJsonFile(text: string, _fileName: string) {
    busy.value = true;
    try {
      const parsed = parseCadDrawingJsonText(text);
      if (!parsed.ok) {
        return { ok: false as const, message: parsed.message };
      }
      const data = parsed.data;
      elements.value = data.elements.map((el) =>
        el.type === 'device' ? { ...el, converted: true } : el,
      ) as CadElement[];
      if (data.layers.length) {
        layers.value = data.layers;
      }
      if (data.logicRules?.length) {
        logicRules.value = data.logicRules as CadLogicRule[];
      }
      if (data.defaultConnectionType) {
        defaultConnectionType.value = data.defaultConnectionType as ConnectionType;
      }
      if (data.defaultPathMode) {
        defaultPathMode.value = data.defaultPathMode;
      }
      refreshCadToolsAndLogic();
      wiringFlags.value.stateRestored = true;
      persist();
      return {
        ok: true as const,
        message: `已加载 ${elements.value.length} 个图元，可继续编辑`,
      };
    } catch (e) {
      return {
        ok: false as const,
        message: e instanceof Error ? e.message : '图纸导入失败',
      };
    } finally {
      busy.value = false;
    }
  }

  function recordPdfExport(fileName: string, fileSizeBytes: number, elementCount: number) {
    lastExportElementCount.value = elementCount;
    exportedFiles.value.unshift({
      id: genId('exp'),
      fileName,
      fileType: 'pdf',
      fileSizeBytes,
      detail: `PDF ${formatBytes(fileSizeBytes)}，${elementCount} 图元`,
      timestamp: new Date().toISOString(),
    });
    wiringFlags.value.drawingExported = true;
    persist();
  }

  function markStateRestoredOnBoot() {
    if (elements.value.length > 0) {
      wiringFlags.value.stateRestored = true;
      refreshCadToolsAndLogic();
      persist();
    }
  }

  function addTerminalRule(input: {
    fromDeviceType: string;
    fromPortType: string;
    toDeviceType: string;
    toPortType: string;
    connectionType: ConnectionType;
    allowed?: boolean;
  }) {
    const result = connectionRules.addTerminalRule({
      ...input,
      cableType: input.connectionType,
    });
    if (!result.rule) {
      lastValidationMsg.value = result.message;
      return null;
    }
    lastValidationMsg.value = `端子规则已生效：${result.message}`;
    wiringFlags.value.terminalConfigured = true;
    persist();
    return result.rule;
  }

  function removeTerminalRule(id: string) {
    connectionRules.removeTerminalRule(id);
  }

  function configureTerminalRule(id: string, allowed: boolean) {
    connectionRules.configureTerminalRule(id, allowed);
  }

  function addCableTrayRule(input: {
    fromDeviceType: string;
    toDeviceType: string;
    connectionType: ConnectionType;
    routing: string;
    capacity?: number;
    name?: string;
  }) {
    const rule = connectionRules.addCableTrayRule({
      fromDeviceType: input.fromDeviceType,
      toDeviceType: input.toDeviceType,
      cableType: input.connectionType,
      routing: input.routing,
      capacity: input.capacity,
      name: input.name,
    });
    wiringFlags.value.cableTrayConfigured = true;
    persist();
    return rule;
  }

  function removeCableTrayRule(id: string) {
    connectionRules.removeCableTrayRule(id);
  }

  function configureCableTray(id: string, patch: Partial<CadCableTrayRule>) {
    const normalized = { ...patch } as Partial<CadCableTrayRule>;
    if (patch.connectionType && !patch.cableType) {
      normalized.cableType = patch.connectionType;
    }
    connectionRules.configureCableTray(id, normalized);
  }

  function deleteSelected() {
    if (selectedIds.value.length === 0) return;
    const removed = new Set(selectedIds.value);
    elements.value = elements.value.filter((e) => {
      if (removed.has(e.id)) return false;
      if (e.type === 'connection' && (removed.has(e.fromId) || removed.has(e.toId))) return false;
      return true;
    });
    selectedIds.value = [];
    touchPersist();
  }

  function copySelected() {
    clipboard.value = elements.value
      .filter((e) => selectedIds.value.includes(e.id))
      .map((e) => JSON.parse(JSON.stringify(e)));
  }

  function pasteClipboard(offset = 20) {
    const newIds: string[] = [];
    for (const item of clipboard.value) {
      const copy = { ...item, id: genId(item.type) } as CadElement;
      if ('x' in copy && typeof copy.x === 'number') copy.x += offset;
      if ('y' in copy && typeof copy.y === 'number') copy.y += offset;
      if (copy.type === 'line' || copy.type === 'dimension') {
        copy.x1 += offset;
        copy.y1 += offset;
        copy.x2 += offset;
        copy.y2 += offset;
      }
      elements.value.push(copy);
      newIds.push(copy.id);
    }
    selectedIds.value = newIds;
  }

  function selectAt(point: { x: number; y: number }, additive = false) {
    const visible = [...elements.value].reverse().filter((el) => isLayerVisible(el.layerId));
    const connectionPaths = buildAllCadConnectionPaths(elements.value);

    const wireHit = pickWireAtPoint(point, elements.value, connectionPaths, isLayerVisible);

    const hitDevice = visible.find(
      (el) =>
        el.type === 'device' &&
        point.x >= el.x &&
        point.x <= el.x + 48 &&
        point.y >= el.y &&
        point.y <= el.y + 48,
    );

    const hitDimension = visible.find(
      (el) =>
        el.type === 'dimension' &&
        hitTestLineSegment(point, el.x1, el.y1, el.x2, el.y2, 8),
    );

    const hitRect = visible.find(
      (el) =>
        el.type === 'rect' &&
        point.x >= el.x &&
        point.x <= el.x + el.width &&
        point.y >= el.y &&
        point.y <= el.y + el.height,
    );

    const hit = wireHit ?? hitDevice ?? hitDimension ?? hitRect;

    if (!additive) selectedIds.value = [];
    if (hit && !selectedIds.value.includes(hit.id)) selectedIds.value.push(hit.id);
    else if (!hit && !additive) selectedIds.value = [];
  }

  function selectionCanMove(): boolean {
    for (const id of selectedIds.value) {
      const el = elements.value.find((e) => e.id === id);
      if (!el) continue;
      if (el.type === 'connection') {
        if (isLayerLocked(el.layerId)) continue;
        const from = elements.value.find((e) => e.id === el.fromId);
        const to = elements.value.find((e) => e.id === el.toId);
        if (from && !isLayerLocked(from.layerId)) return true;
        if (to && !isLayerLocked(to.layerId)) return true;
        continue;
      }
      if (!isLayerLocked(el.layerId)) return true;
    }
    return false;
  }

  function moveSelected(dx: number, dy: number) {
    if (dx === 0 && dy === 0) return;

    const deviceIdsToMove = new Set<string>();
    for (const id of selectedIds.value) {
      const el = elements.value.find((e) => e.id === id);
      if (!el) continue;
      if (el.type === 'device' && !isLayerLocked(el.layerId)) {
        deviceIdsToMove.add(el.id);
      }
      if (el.type === 'connection' && !isLayerLocked(el.layerId)) {
        deviceIdsToMove.add(el.fromId);
        deviceIdsToMove.add(el.toId);
      }
    }

    for (const el of elements.value) {
      if (el.type === 'device' && deviceIdsToMove.has(el.id)) {
        if (isLayerLocked(el.layerId)) continue;
        el.x += dx;
        el.y += dy;
        continue;
      }
      if (!selectedIds.value.includes(el.id)) continue;
      if (isLayerLocked(el.layerId)) continue;
      if ('x' in el && typeof el.x === 'number') el.x += dx;
      if ('y' in el && typeof el.y === 'number') el.y += dy;
      if (el.type === 'line' || el.type === 'dimension') {
        el.x1 += dx;
        el.y1 += dy;
        el.x2 += dx;
        el.y2 += dy;
      }
    }
  }

  function initFrame() {
    if (elements.value.some((e) => e.type === 'rect' && e.layerId === 'layer-frame')) return;
    elements.value.unshift({
      id: genId('rect'),
      type: 'rect',
      layerId: 'layer-frame',
      x: 40, y: 30, width: 720, height: 480,
    });
  }

  function clearScene() {
    tool.value = 'select';
    elements.value = [];
    selectedIds.value = [];
    connectFromId.value = null;
    connectFromPort.value = null;
    clipboard.value = [];
    lastValidationMsg.value = '';
    initFrame();
    touchPersist();
  }

  function clearAll() {
    tool.value = 'select';
    layers.value = DEFAULT_LAYERS.map((l) => ({ ...l }));
    activeLayerId.value = 'layer-device';
    elements.value = [];
    selectedIds.value = [];
    connectFromId.value = null;
    connectFromPort.value = null;
    clipboard.value = [];
    lastValidationMsg.value = '';
    logicRules.value = JSON.parse(JSON.stringify(DEFAULT_LOGIC_RULES));
    exportedFiles.value = [];
    wiringFlags.value = defaultWiringFlags();
    lastExportElementCount.value = 0;
    connectionRules.resetToDefaults();
    useSceneToolRegistry().clearAll();
    localStorage.removeItem(STORAGE_KEY);
    initFrame();
    persist();
  }

  return {
    tool, layers, activeLayerId, activeLayer, elements, selectedIds,
    connectFromId, connectFromPort, clipboard, lastValidationMsg, busy,
    terminalRules, cableTrayRules, defaultConnectionType, defaultPathMode,
    logicRules, exportedFiles, wiringFlags, lastExportElementCount, exportVerifyRows,
    visibleElements, isLayerVisible, isLayerLocked,
    addLayer, toggleLayerVisible, toggleLayerLock, setActiveLayer,
    addLine, addRect, addDimension, addDevice, addConnection, pickConnectPort,
    addTerminalRule, removeTerminalRule, configureTerminalRule,
    addCableTrayRule, removeCableTrayRule, configureCableTray,
    configureLogicRule, registerToolFromFileName,
    exportDrawingJson, importDrawingJsonFile, recordPdfExport, markStateRestoredOnBoot,
    getDeviceCenter, deleteSelected, copySelected, pasteClipboard,
    selectAt, moveSelected, selectionCanMove, initFrame, clearScene, clearAll, persist, touchPersist,
  };
});

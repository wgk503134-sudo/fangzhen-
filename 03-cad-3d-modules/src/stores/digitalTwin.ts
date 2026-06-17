import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { TWIN_CAMERAS, WALL_COLS, WALL_ROWS, type WallLayoutMode, type TwinCamera } from '@/data/twinDevices';
import { ALARM_TYPE_LABEL, type TwinAlarmType } from '@/data/twinAlarms';
import { getVideoWallAdapter } from '@/adapters/videoWallAdapter';
import { getDeviceControlAdapter, type TrackPoint } from '@/adapters/deviceControlAdapter';
import { useDemoStore } from '@/stores/demo';
import { downloadJsonBlob, genTwinTimestamp } from '@/utils/twinExport';

const STORAGE_KEY = 'sec-sim-digital-twin-v1';

export interface WallCell {
  id: number;
  row: number;
  col: number;
  cameraId: string | null;
  alarmActive: boolean;
  syncLatencyMs: number;
}

export interface KeyboardActionRecord {
  id: string;
  action: string;
  cameraId: string;
  syncLatencyMs: number;
  timestamp: string;
}

export interface PresetRecord {
  id: string;
  cameraId: string;
  name: string;
  createdAt: string;
}

export interface CruiseConfig {
  running: boolean;
  intervalSec: number;
  currentPresetIndex: number;
  presetIds: string[];
}

export interface TrackRecord {
  id: string;
  cameraId: string;
  name: string;
  points: TrackPoint[];
  createdAt: string;
}

export interface ActiveTrackRecording {
  cameraId: string;
  startedAt: string;
  points: TrackPoint[];
}

export interface TwinAlarmRecord {
  id: string;
  cameraId: string;
  cameraName: string;
  type: TwinAlarmType;
  message: string;
  wallCellId: number | null;
  responseMs: number;
  triggeredAt: string;
  clearedAt: string | null;
  active: boolean;
}

export interface AlarmFilters {
  timeRange: 'all' | '1h' | '24h';
  type: TwinAlarmType | 'all';
  deviceId: string | 'all';
}

export interface TwinEvidenceRecord {
  id: string;
  category:
    | 'wall-bind'
    | 'keyboard'
    | 'layout'
    | 'roam'
    | 'preset'
    | 'cruise'
    | 'track'
    | 'alarm'
    | 'alarm-search'
    | 'sync';
  summary: string;
  detail: Record<string, string | number | boolean>;
  timestamp: string;
}

export interface ReplayState {
  active: boolean;
  trackId: string | null;
  currentStep: number;
  totalSteps: number;
  stepLabel: string;
}

interface TwinScoreFlags {
  maxCamerasOnWall: number;
  keyboardOps: number;
  lastSyncLatency: number;
  alarmTriggered: boolean;
  alarmOnWall: boolean;
  alarmCleared: boolean;
  alarmFiltered: boolean;
  layoutSwitched: boolean;
  roamDone: boolean;
  presetConfigured: boolean;
  presetGoto: boolean;
  cruiseStarted: boolean;
  trackRecorded: boolean;
  trackReplayComplete: boolean;
}

interface PersistedTwinState {
  wallLayout: WallLayoutMode;
  wallCells: WallCell[];
  cameras: TwinCamera[];
  selectedCameraId: string | null;
  keyboardActions: KeyboardActionRecord[];
  presets: PresetRecord[];
  cruiseConfig: CruiseConfig;
  trackRecords: TrackRecord[];
  activeTrackRecording: ActiveTrackRecording | null;
  alarms: TwinAlarmRecord[];
  alarmFilters: AlarmFilters;
  syncLatency: number;
  evidenceRecords: TwinEvidenceRecord[];
  selectedWallCellId: number | null;
  replayState: ReplayState;
  scoreFlags: TwinScoreFlags;
}

function genId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function initWallCells(): WallCell[] {
  const cells: WallCell[] = [];
  let id = 0;
  for (let row = 0; row < WALL_ROWS; row++) {
    for (let col = 0; col < WALL_COLS; col++) {
      cells.push({ id, row, col, cameraId: null, alarmActive: false, syncLatencyMs: 0 });
      id++;
    }
  }
  return cells;
}

function defaultScoreFlags(): TwinScoreFlags {
  return {
    maxCamerasOnWall: 0,
    keyboardOps: 0,
    lastSyncLatency: 0,
    alarmTriggered: false,
    alarmOnWall: false,
    alarmCleared: false,
    alarmFiltered: false,
    layoutSwitched: false,
    roamDone: false,
    presetConfigured: false,
    presetGoto: false,
    cruiseStarted: false,
    trackRecorded: false,
    trackReplayComplete: false,
  };
}

function loadPersisted(): PersistedTwinState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as PersistedTwinState;
  } catch {
    /* ignore */
  }
  return null;
}

export const useDigitalTwinStore = defineStore('digitalTwin', () => {
  const persisted = loadPersisted();
  const wallAdapter = getVideoWallAdapter();
  const deviceAdapter = getDeviceControlAdapter();

  const wallLayout = ref<WallLayoutMode>(persisted?.wallLayout ?? 'grid-12');
  const wallCells = ref<WallCell[]>(persisted?.wallCells ?? initWallCells());
  const cameras = ref<TwinCamera[]>(persisted?.cameras ?? JSON.parse(JSON.stringify(TWIN_CAMERAS)));
  const selectedCameraId = ref<string | null>(persisted?.selectedCameraId ?? TWIN_CAMERAS[0]?.id ?? null);
  const keyboardActions = ref<KeyboardActionRecord[]>(persisted?.keyboardActions ?? []);
  const presets = ref<PresetRecord[]>(persisted?.presets ?? []);
  const cruiseConfig = ref<CruiseConfig>(
    persisted?.cruiseConfig ?? { running: false, intervalSec: 5, currentPresetIndex: 0, presetIds: [] },
  );
  const trackRecords = ref<TrackRecord[]>(persisted?.trackRecords ?? []);
  const activeTrackRecording = ref<ActiveTrackRecording | null>(persisted?.activeTrackRecording ?? null);
  const alarms = ref<TwinAlarmRecord[]>(persisted?.alarms ?? []);
  const alarmFilters = ref<AlarmFilters>(
    persisted?.alarmFilters ?? { timeRange: 'all', type: 'all', deviceId: 'all' },
  );
  const syncLatency = ref(persisted?.syncLatency ?? 0);
  const evidenceRecords = ref<TwinEvidenceRecord[]>(persisted?.evidenceRecords ?? []);
  const selectedWallCellId = ref<number | null>(persisted?.selectedWallCellId ?? 0);
  const replayState = ref<ReplayState>(
    persisted?.replayState ?? { active: false, trackId: null, currentStep: 0, totalSteps: 0, stepLabel: '' },
  );
  const scoreFlags = ref<TwinScoreFlags>(persisted?.scoreFlags ?? defaultScoreFlags());
  const busy = ref(false);

  const camerasOnWallCount = computed(
    () => wallCells.value.filter((c) => c.cameraId).length,
  );

  const filteredAlarms = computed(() => {
    const now = Date.now();
    return alarms.value.filter((a) => {
      if (alarmFilters.value.type !== 'all' && a.type !== alarmFilters.value.type) return false;
      if (alarmFilters.value.deviceId !== 'all' && a.cameraId !== alarmFilters.value.deviceId) return false;
      if (alarmFilters.value.timeRange === '1h') {
        return now - new Date(a.triggeredAt).getTime() <= 3600000;
      }
      if (alarmFilters.value.timeRange === '24h') {
        return now - new Date(a.triggeredAt).getTime() <= 86400000;
      }
      return true;
    });
  });

  const twinLogs = computed(() => {
    const demo = useDemoStore();
    return demo.logs.filter((l) => l.module.includes('孪生') || l.module.includes('数字孪生')).slice(0, 10);
  });

  function persist() {
    const state: PersistedTwinState = {
      wallLayout: wallLayout.value,
      wallCells: wallCells.value,
      cameras: cameras.value,
      selectedCameraId: selectedCameraId.value,
      keyboardActions: keyboardActions.value,
      presets: presets.value,
      cruiseConfig: cruiseConfig.value,
      trackRecords: trackRecords.value,
      activeTrackRecording: activeTrackRecording.value,
      alarms: alarms.value,
      alarmFilters: alarmFilters.value,
      syncLatency: syncLatency.value,
      evidenceRecords: evidenceRecords.value,
      selectedWallCellId: selectedWallCellId.value,
      replayState: replayState.value,
      scoreFlags: scoreFlags.value,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function logTwin(action: string, message: string, status: 'success' | 'warning' | 'info' = 'success') {
    useDemoStore().addLog(action, '数字孪生', message, status);
  }

  function addEvidence(
    category: TwinEvidenceRecord['category'],
    summary: string,
    detail: Record<string, string | number | boolean>,
  ) {
    evidenceRecords.value.unshift({
      id: genId('ev'),
      category,
      summary,
      detail,
      timestamp: new Date().toISOString(),
    });
    if (evidenceRecords.value.length > 80) evidenceRecords.value.length = 80;
  }

  function syncDemoAlarm(alarm: TwinAlarmRecord) {
    useDemoStore().registerAlarm({
      level: alarm.type === 'motion' ? 'warning' : 'critical',
      source: alarm.cameraName,
      message: alarm.message,
      wallSlot: alarm.wallCellId != null ? `W${alarm.wallCellId + 1}` : '—',
      handled: !alarm.active,
    });
  }

  function checkScores() {
    const demo = useDemoStore();
    const f = scoreFlags.value;

    if (
      f.maxCamerasOnWall >= 2 &&
      f.keyboardOps >= 1 &&
      f.lastSyncLatency > 0 &&
      f.lastSyncLatency <= 200
    ) {
      demo.completeScoreItem(
        'twin-video-wall-keyboard',
        `上墙 ${f.maxCamerasOnWall} 路，键盘操作 ${f.keyboardOps} 次，同步延迟 ${f.lastSyncLatency}ms`,
      );
    }

    if (f.alarmTriggered && f.alarmOnWall && f.alarmCleared && f.alarmFiltered) {
      demo.completeScoreItem(
        'twin-alarm-wall-record',
        '移动侦测报警已触发、上墙、解除，并完成历史检索',
      );
    }

    if (
      f.layoutSwitched &&
      f.roamDone &&
      f.presetConfigured &&
      f.presetGoto &&
      f.cruiseStarted &&
      f.trackRecorded &&
      f.trackReplayComplete
    ) {
      demo.completeScoreItem(
        'twin-core-control',
        `分屏/漫游/预置点/巡航/轨迹录制回放已完成，预置点 ${presets.value.length} 个，轨迹 ${trackRecords.value.length} 条`,
      );
    }
  }

  async function bindCameraToCell(cellId: number, cameraId: string) {
    busy.value = true;
    const result = await wallAdapter.bindCameraToWall(cellId, cameraId);
    const cell = wallCells.value.find((c) => c.id === cellId);
    if (cell) {
      cell.cameraId = cameraId;
      cell.syncLatencyMs = result.syncLatencyMs;
    }
    syncLatency.value = result.syncLatencyMs;
    scoreFlags.value.lastSyncLatency = result.syncLatencyMs;
    const count = camerasOnWallCount.value;
    if (count > scoreFlags.value.maxCamerasOnWall) scoreFlags.value.maxCamerasOnWall = count;

    const cam = cameras.value.find((c) => c.id === cameraId);
    addEvidence('wall-bind', result.message, {
      cellId,
      cameraId,
      cameraName: cam?.name ?? cameraId,
      syncLatencyMs: result.syncLatencyMs,
      wallLayout: wallLayout.value,
      camerasOnWall: count,
    });
    logTwin('摄像机上墙', result.message);
    busy.value = false;
    persist();
    checkScores();
  }

  async function handleKeyboardPtz(direction: 'up' | 'down' | 'left' | 'right' | 'stop') {
    const camId = selectedCameraId.value;
    if (!camId) return;
    const result = await deviceAdapter.ptzMove(camId, direction);
    syncLatency.value = result.syncLatencyMs;
    scoreFlags.value.lastSyncLatency = result.syncLatencyMs;
    scoreFlags.value.keyboardOps += 1;
    keyboardActions.value.unshift({
      id: genId('kbd'),
      action: `PTZ-${direction}`,
      cameraId: camId,
      syncLatencyMs: result.syncLatencyMs,
      timestamp: new Date().toISOString(),
    });
    addEvidence('keyboard', result.message, {
      action: direction,
      cameraId: camId,
      syncLatencyMs: result.syncLatencyMs,
      keyboardOps: scoreFlags.value.keyboardOps,
    });
    addEvidence('sync', `同步延迟 ${result.syncLatencyMs}ms`, { syncLatencyMs: result.syncLatencyMs });
    logTwin('网络键盘控制', result.message);
    persist();
    checkScores();
  }

  async function handleZoom(action: 'zoom-in' | 'zoom-out') {
    const camId = selectedCameraId.value;
    if (!camId) return;
    const result = await deviceAdapter.zoom(camId, action);
    syncLatency.value = result.syncLatencyMs;
    scoreFlags.value.keyboardOps += 1;
    scoreFlags.value.lastSyncLatency = result.syncLatencyMs;
    keyboardActions.value.unshift({
      id: genId('kbd'),
      action,
      cameraId: camId,
      syncLatencyMs: result.syncLatencyMs,
      timestamp: new Date().toISOString(),
    });
    logTwin('变倍控制', result.message);
    persist();
    checkScores();
  }

  async function handleFocus(action: 'focus-near' | 'focus-far') {
    const camId = selectedCameraId.value;
    if (!camId) return;
    const result = await deviceAdapter.focus(camId, action);
    scoreFlags.value.keyboardOps += 1;
    scoreFlags.value.lastSyncLatency = result.syncLatencyMs;
    syncLatency.value = result.syncLatencyMs;
    logTwin('聚焦控制', result.message);
    persist();
    checkScores();
  }

  async function switchLayout(layout: WallLayoutMode) {
    const result = await wallAdapter.switchLayout(layout);
    wallLayout.value = layout;
    scoreFlags.value.layoutSwitched = true;
    addEvidence('layout', result.message, { layout, activeCells: result.activeCells.length });
    logTwin('分屏切换', result.message);
    persist();
    checkScores();
  }

  async function roamWindow(fromCellId: number, toCellId: number) {
    const from = wallCells.value.find((c) => c.id === fromCellId);
    if (!from?.cameraId) return;
    const camId = from.cameraId;
    const result = await wallAdapter.roamWindow(fromCellId, toCellId);
    from.cameraId = null;
    const to = wallCells.value.find((c) => c.id === toCellId);
    if (to) {
      to.cameraId = camId;
      to.syncLatencyMs = result.syncLatencyMs;
    }
    syncLatency.value = result.syncLatencyMs;
    scoreFlags.value.roamDone = true;
    addEvidence('roam', result.message, { fromCellId, toCellId, cameraId: camId });
    logTwin('画面漫游', result.message);
    persist();
    checkScores();
  }

  async function savePreset(name: string) {
    const camId = selectedCameraId.value;
    if (!camId) return;
    const result = await deviceAdapter.setPreset(camId, name);
    presets.value.push({
      id: result.presetId,
      cameraId: camId,
      name: result.presetName,
      createdAt: new Date().toISOString(),
    });
    scoreFlags.value.presetConfigured = true;
    addEvidence('preset', result.message, { presetId: result.presetId, presetCount: presets.value.length });
    logTwin('配置预置点', result.message);
    persist();
    checkScores();
  }

  async function gotoPreset(presetId: string) {
    const preset = presets.value.find((p) => p.id === presetId);
    if (!preset) return;
    const result = await deviceAdapter.gotoPreset(preset.cameraId, presetId);
    scoreFlags.value.presetGoto = true;
    addEvidence('preset', result.message, { presetId, action: 'goto' });
    logTwin('切换预置点', result.message);
    persist();
    checkScores();
  }

  async function startCruise() {
    const ids = presets.value.map((p) => p.id);
    if (!ids.length) {
      logTwin('启动巡航', '请先配置预置点', 'warning');
      return;
    }
    const result = await wallAdapter.startCruise(cruiseConfig.value.intervalSec, ids);
    cruiseConfig.value = {
      running: true,
      intervalSec: cruiseConfig.value.intervalSec,
      currentPresetIndex: 0,
      presetIds: ids,
    };
    scoreFlags.value.cruiseStarted = true;
    addEvidence('cruise', result.message, {
      intervalSec: cruiseConfig.value.intervalSec,
      presetCount: ids.length,
    });
    logTwin('预置点巡航', result.message);
    persist();
    checkScores();
  }

  async function stopCruise() {
    await wallAdapter.stopCruise();
    cruiseConfig.value.running = false;
    logTwin('停止巡航', '巡航已停止');
    persist();
  }

  async function startTrackRecord() {
    const camId = selectedCameraId.value;
    if (!camId) return;
    await deviceAdapter.startTrackRecord(camId);
    activeTrackRecording.value = {
      cameraId: camId,
      startedAt: new Date().toISOString(),
      points: [],
    };
    logTwin('轨迹录制', '录制中…', 'info');
    persist();
  }

  async function stopTrackRecord() {
    const rec = activeTrackRecording.value;
    if (!rec) return;
    const points: TrackPoint[] = [
      { x: 0, y: 0, zoom: 1, t: 0 },
      { x: 15, y: 8, zoom: 1.2, t: 500 },
      { x: 30, y: -5, zoom: 1.5, t: 1000 },
      { x: 45, y: 10, zoom: 2, t: 1500 },
      { x: 20, y: 0, zoom: 1, t: 2000 },
    ];
    const result = await deviceAdapter.stopTrackRecord(rec.cameraId, points);
    trackRecords.value.unshift({
      id: result.trackId,
      cameraId: rec.cameraId,
      name: `轨迹-${new Date().toLocaleTimeString('zh-CN')}`,
      points,
      createdAt: new Date().toISOString(),
    });
    activeTrackRecording.value = null;
    scoreFlags.value.trackRecorded = true;
    addEvidence('track', result.message, { trackId: result.trackId, pointCount: result.pointCount });
    logTwin('轨迹保存', result.message);
    persist();
    checkScores();
  }

  async function replayTrack(trackId: string) {
    const track = trackRecords.value.find((t) => t.id === trackId);
    if (!track) return;
    replayState.value = {
      active: true,
      trackId,
      currentStep: 0,
      totalSteps: track.points.length,
      stepLabel: '准备回放…',
    };
    logTwin('轨迹回放', `开始回放 ${track.name}`, 'info');
    persist();

    const result = await deviceAdapter.replayTrack(trackId, track.points);
    for (let i = 0; i < result.steps.length; i++) {
      replayState.value.currentStep = i + 1;
      replayState.value.stepLabel = result.steps[i].action;
      await new Promise((r) => setTimeout(r, 400));
      persist();
    }
    replayState.value.active = false;
    replayState.value.stepLabel = '回放完成';
    scoreFlags.value.trackReplayComplete = true;
    addEvidence('track', result.message, {
      trackId,
      replaySteps: result.steps.length,
      completed: result.completed,
    });
    logTwin('轨迹回放', result.message);
    persist();
    checkScores();
  }

  async function triggerMotionAlarm(cameraId?: string) {
    const camId = cameraId ?? selectedCameraId.value ?? cameras.value[0].id;
    const cam = cameras.value.find((c) => c.id === camId)!;
    const alarmId = genId('alarm');
    const triggeredAt = new Date().toISOString();

    const wallResult = await wallAdapter.triggerAlarmWall(camId, alarmId);
    const targetCell = wallCells.value.find((c) => c.id === wallResult.cellId) ?? wallCells.value[0];
    if (targetCell) {
      targetCell.cameraId = camId;
      targetCell.alarmActive = true;
      targetCell.syncLatencyMs = wallResult.responseMs;
    }
    cam.status = 'alarm';

    const alarm: TwinAlarmRecord = {
      id: alarmId,
      cameraId: camId,
      cameraName: cam.name,
      type: 'motion',
      message: ALARM_TYPE_LABEL.motion + '：' + cam.name,
      wallCellId: targetCell?.id ?? 0,
      responseMs: wallResult.responseMs,
      triggeredAt,
      clearedAt: null,
      active: true,
    };
    alarms.value.unshift(alarm);
    syncDemoAlarm(alarm);

    scoreFlags.value.alarmTriggered = true;
    scoreFlags.value.alarmOnWall = true;
    addEvidence('alarm', wallResult.message, {
      alarmId,
      cameraId: camId,
      alarmType: 'motion',
      wallCellId: targetCell?.id ?? 0,
      responseMs: wallResult.responseMs,
      triggeredAt,
    });
    logTwin('触发移动侦测报警', wallResult.message, 'warning');
    persist();
    checkScores();
    return alarm;
  }

  async function clearAlarm(alarmId: string) {
    const alarm = alarms.value.find((a) => a.id === alarmId);
    if (!alarm) return;
    alarm.active = false;
    alarm.clearedAt = new Date().toISOString();
    const cam = cameras.value.find((c) => c.id === alarm.cameraId);
    if (cam) cam.status = 'online';
    if (alarm.wallCellId != null) {
      const cell = wallCells.value.find((c) => c.id === alarm.wallCellId);
      if (cell) {
        cell.alarmActive = false;
        await wallAdapter.clearAlarmWall(cell.id);
      }
    }
    scoreFlags.value.alarmCleared = true;
    syncDemoAlarm(alarm);
    addEvidence('alarm', `报警已解除：${alarm.cameraName}`, {
      alarmId,
      clearedAt: alarm.clearedAt,
    });
    logTwin('解除报警', `${alarm.cameraName} 报警已解除`);
    persist();
    checkScores();
  }

  function applyAlarmFilters(filters: Partial<AlarmFilters>) {
    Object.assign(alarmFilters.value, filters);
    scoreFlags.value.alarmFiltered = true;
    addEvidence('alarm-search', '报警记录检索', {
      timeRange: alarmFilters.value.timeRange,
      type: alarmFilters.value.type,
      deviceId: alarmFilters.value.deviceId,
      resultCount: filteredAlarms.value.length,
    });
    logTwin('报警检索', `筛选结果 ${filteredAlarms.value.length} 条`);
    persist();
    checkScores();
  }

  function selectCamera(id: string) {
    selectedCameraId.value = id;
    persist();
  }

  function selectWallCell(id: number) {
    selectedWallCellId.value = id;
    persist();
  }

  function exportTwinReport() {
    const payload = {
      exportedAt: new Date().toISOString(),
      wallLayout: wallLayout.value,
      camerasOnWall: camerasOnWallCount.value,
      syncLatencyMs: syncLatency.value,
      keyboardActionCount: keyboardActions.value.length,
      presets: presets.value,
      cruiseConfig: cruiseConfig.value,
      trackRecords: trackRecords.value,
      alarms: alarms.value,
      evidenceRecords: evidenceRecords.value,
      scoreFlags: scoreFlags.value,
    };
    const fileName = `数字孪生演示记录_${genTwinTimestamp()}.json`;
    downloadJsonBlob(payload, fileName);
    useDemoStore().registerExport('digital-twin', 'JSON', fileName, `证据 ${evidenceRecords.value.length} 条，报警 ${alarms.value.length} 条`);
    logTwin('导出演示记录', `已生成 ${fileName}`);
    return fileName;
  }

  function clearAll() {
    wallLayout.value = 'grid-12';
    wallCells.value = initWallCells();
    cameras.value = JSON.parse(JSON.stringify(TWIN_CAMERAS));
    selectedCameraId.value = TWIN_CAMERAS[0]?.id ?? null;
    keyboardActions.value = [];
    presets.value = [];
    cruiseConfig.value = { running: false, intervalSec: 5, currentPresetIndex: 0, presetIds: [] };
    trackRecords.value = [];
    activeTrackRecording.value = null;
    alarms.value = [];
    alarmFilters.value = { timeRange: 'all', type: 'all', deviceId: 'all' };
    syncLatency.value = 0;
    evidenceRecords.value = [];
    selectedWallCellId.value = 0;
    replayState.value = { active: false, trackId: null, currentStep: 0, totalSteps: 0, stepLabel: '' };
    scoreFlags.value = defaultScoreFlags();
    localStorage.removeItem(STORAGE_KEY);
    persist();
  }

  return {
    wallLayout,
    wallCells,
    cameras,
    selectedCameraId,
    keyboardActions,
    presets,
    cruiseConfig,
    trackRecords,
    activeTrackRecording,
    alarms,
    alarmFilters,
    syncLatency,
    evidenceRecords,
    selectedWallCellId,
    replayState,
    scoreFlags,
    busy,
    camerasOnWallCount,
    filteredAlarms,
    twinLogs,
    bindCameraToCell,
    handleKeyboardPtz,
    handleZoom,
    handleFocus,
    switchLayout,
    roamWindow,
    savePreset,
    gotoPreset,
    startCruise,
    stopCruise,
    startTrackRecord,
    stopTrackRecord,
    replayTrack,
    triggerMotionAlarm,
    clearAlarm,
    applyAlarmFilters,
    selectCamera,
    selectWallCell,
    exportTwinReport,
    clearAll,
    persist,
    checkScores,
  };
});

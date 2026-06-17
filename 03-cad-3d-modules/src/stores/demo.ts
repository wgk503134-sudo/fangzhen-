import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import {
  SCORE_MODULES,
  TOTAL_SCORE,
  getAllScoreItemIds,
  getDemoAvailableMaxScore,
  type ScoreModule,
} from '@/data/scoreItems';
import {
  PLATFORM_META,
  DEMO_STATUS_LABEL,
  type DemoReadyStatus,
} from '@/data/platformMeta';
import {
  inferEvidenceFromLogs,
  type ScoreItemRecord,
  type ExportRecord,
  type AlarmRecord,
} from '@/utils/reportExport';
import { getModuleDemoState, type ModuleDemoState } from '@/data/demoPresentation';

const STORAGE_KEY = 'sec-sim-demo-v2';

export interface OperationLog {
  id: string;
  action: string;
  module: string;
  status: 'success' | 'warning' | 'info';
  message: string;
  timestamp: string;
}

interface PersistedState {
  completedIds: string[];
  scoreRecords: ScoreItemRecord[];
  exportRecords: ExportRecord[];
  alarmRecords: AlarmRecord[];
  logs: OperationLog[];
  demoStatus: DemoReadyStatus;
  presentationMode?: boolean;
  reportGeneratedAt?: string | null;
  lastReportMarkdown?: string | null;
  lastReportJson?: string | null;
}

const MODULE_LABELS: Record<ExportRecord['module'], string> = {
  'three-editor': '3D 编辑器',
  'cad-editor': 'CAD 图纸',
  network: '虚实组网',
  'digital-twin': '数字孪生',
};

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PersistedState;
      return {
        completedIds: parsed.completedIds ?? [],
        scoreRecords: parsed.scoreRecords ?? [],
        exportRecords: parsed.exportRecords ?? [],
        alarmRecords: parsed.alarmRecords ?? [],
        logs: parsed.logs ?? [],
        demoStatus: parsed.demoStatus ?? 'idle',
        presentationMode: parsed.presentationMode ?? false,
        reportGeneratedAt: parsed.reportGeneratedAt ?? null,
        lastReportMarkdown: parsed.lastReportMarkdown ?? null,
        lastReportJson: parsed.lastReportJson ?? null,
      };
    }
  } catch {
    /* ignore */
  }
  return {
    completedIds: [],
    scoreRecords: [],
    exportRecords: [],
    alarmRecords: [],
    logs: [],
    demoStatus: 'idle',
    presentationMode: false,
    reportGeneratedAt: null,
    lastReportMarkdown: null,
    lastReportJson: null,
  };
}

function saveState(state: PersistedState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function genId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export const useDemoStore = defineStore('demo', () => {
  const persisted = loadState();
  const completedIds = ref<string[]>([...persisted.completedIds]);
  const scoreRecords = ref<ScoreItemRecord[]>([...persisted.scoreRecords]);
  const exportRecords = ref<ExportRecord[]>([...persisted.exportRecords]);
  const alarmRecords = ref<AlarmRecord[]>([...persisted.alarmRecords]);
  const logs = ref<OperationLog[]>([...persisted.logs]);
  const demoStatus = ref<DemoReadyStatus>(persisted.demoStatus);
  const presentationMode = ref<boolean>(persisted.presentationMode ?? false);
  const reportGeneratedAt = ref<string | null>(persisted.reportGeneratedAt ?? null);
  const lastReportMarkdown = ref<string | null>(persisted.lastReportMarkdown ?? null);
  const lastReportJson = ref<string | null>(persisted.lastReportJson ?? null);

  const totalItemCount = getAllScoreItemIds().length;
  const completedCount = computed(() => completedIds.value.length);

  const totalEarnedPoints = computed(() => {
    let sum = 0;
    for (const mod of SCORE_MODULES) {
      for (const item of mod.items) {
        if (completedIds.value.includes(item.id)) sum += item.points;
      }
    }
    return sum;
  });

  const completionRate = computed(() =>
    Math.round((totalEarnedPoints.value / TOTAL_SCORE) * 100),
  );

  const demoAvailableMaxScore = computed(() => getDemoAvailableMaxScore());

  const moduleScores = computed(() =>
    SCORE_MODULES.map((mod) => {
      const earned = mod.items
        .filter((i) => completedIds.value.includes(i.id))
        .reduce((s, i) => s + i.points, 0);
      const doneCount = mod.items.filter((i) =>
        completedIds.value.includes(i.id),
      ).length;
      return {
        ...mod,
        earnedPoints: earned,
        doneCount,
        totalItems: mod.items.length,
        rate: mod.totalPoints > 0 ? Math.round((earned / mod.totalPoints) * 100) : 0,
      };
    }),
  );

  function persist() {
    saveState({
      completedIds: completedIds.value,
      scoreRecords: scoreRecords.value,
      exportRecords: exportRecords.value,
      alarmRecords: alarmRecords.value,
      logs: logs.value,
      demoStatus: demoStatus.value,
      presentationMode: presentationMode.value,
      reportGeneratedAt: reportGeneratedAt.value,
      lastReportMarkdown: lastReportMarkdown.value,
      lastReportJson: lastReportJson.value,
    });
  }

  function addLog(
    action: string,
    module: string,
    message: string,
    status: OperationLog['status'] = 'success',
  ) {
    logs.value.unshift({
      id: genId('log'),
      action,
      module,
      status,
      message,
      timestamp: new Date().toISOString(),
    });
    if (logs.value.length > 200) logs.value.length = 200;
    persist();
  }

  function completeScoreItem(itemId: string, evidence?: string) {
    const now = new Date().toISOString();
    if (!completedIds.value.includes(itemId)) {
      completedIds.value.push(itemId);
    }
    const ev = evidence ?? inferEvidenceFromLogs(itemId, logs.value);
    const idx = scoreRecords.value.findIndex((r) => r.itemId === itemId);
    if (idx >= 0) {
      scoreRecords.value[idx].evidence = ev;
      if (!scoreRecords.value[idx].completedAt) {
        scoreRecords.value[idx].completedAt = now;
      }
    } else {
      scoreRecords.value.push({ itemId, completedAt: now, evidence: ev });
    }
    persist();
  }

  function getScoreRecord(itemId: string) {
    return scoreRecords.value.find((r) => r.itemId === itemId);
  }

  function registerExport(
    module: ExportRecord['module'],
    exportType: string,
    fileName: string,
    detail: string,
  ) {
    exportRecords.value.unshift({
      id: genId('exp'),
      module,
      moduleLabel: MODULE_LABELS[module],
      exportType,
      fileName,
      detail,
      timestamp: new Date().toISOString(),
    });
    if (exportRecords.value.length > 50) exportRecords.value.length = 50;
    persist();
  }

  function registerAlarm(alarm: Omit<AlarmRecord, 'id' | 'timestamp'> & { timestamp?: string }) {
    alarmRecords.value.unshift({
      id: genId('alarm'),
      timestamp: alarm.timestamp ?? new Date().toISOString(),
      level: alarm.level,
      source: alarm.source,
      message: alarm.message,
      wallSlot: alarm.wallSlot,
      handled: alarm.handled,
    });
    if (alarmRecords.value.length > 50) alarmRecords.value.length = 50;
    persist();
  }

  function checkDemoReady() {
    demoStatus.value = 'checking';
    addLog('演示自检', 'Dashboard', '正在检测离线演示环境…', 'info');
    setTimeout(() => {
      demoStatus.value = 'ready';
      addLog(
        '演示自检',
        'Dashboard',
        `离线模式正常，当前完成 ${completedCount.value}/${totalItemCount} 项`,
        'success',
      );
      persist();
    }, 400);
  }

  function resetDemo() {
    completedIds.value = [];
    scoreRecords.value = [];
    exportRecords.value = [];
    alarmRecords.value = [];
    logs.value = [];
    demoStatus.value = 'idle';
    reportGeneratedAt.value = null;
    lastReportMarkdown.value = null;
    lastReportJson.value = null;
    localStorage.removeItem('sec-sim-network-tests');
    persist();
    addLog('重置演示', 'Dashboard', '演示数据已恢复初始状态', 'warning');
  }

  function enterPresentationMode() {
    presentationMode.value = true;
    demoStatus.value = 'ready';
    addLog('进入演示模式', 'Dashboard', '导航已按推荐顺序排列，各模块显示演示指引', 'success');
    persist();
  }

  function exitPresentationMode() {
    presentationMode.value = false;
    addLog('退出演示模式', 'Dashboard', '已恢复常规导航', 'info');
    persist();
  }

  function markReportGenerated(mdFile: string, jsonFile: string) {
    reportGeneratedAt.value = new Date().toISOString();
    lastReportMarkdown.value = mdFile;
    lastReportJson.value = jsonFile;
    persist();
  }

  const reportGenerated = computed(() => !!reportGeneratedAt.value);

  function getModuleState(
    moduleId: string,
    networkTestCount = 0,
    twinEvidenceCount = 0,
  ): ModuleDemoState {
    return getModuleDemoState(
      moduleId,
      completedIds.value,
      exportRecords.value,
      logs.value,
      networkTestCount,
      twinEvidenceCount,
    );
  }

  async function clearAllDemoData() {
    completedIds.value = [];
    scoreRecords.value = [];
    exportRecords.value = [];
    alarmRecords.value = [];
    logs.value = [];
    demoStatus.value = 'idle';
    reportGeneratedAt.value = null;
    lastReportMarkdown.value = null;
    lastReportJson.value = null;
    localStorage.removeItem('sec-sim-network-tests');
    persist();
    addLog('清空演示数据', '报告中心', '评分、日志、导出与测试记录已全部清空', 'warning');
  }

  function getModuleProgress(mod: ScoreModule) {
    const earned = mod.items
      .filter((i) => completedIds.value.includes(i.id))
      .reduce((s, i) => s + i.points, 0);
    return { earned, total: mod.totalPoints };
  }

  return {
    meta: PLATFORM_META,
    statusLabels: DEMO_STATUS_LABEL,
    demoStatus,
    presentationMode,
    reportGeneratedAt,
    lastReportMarkdown,
    lastReportJson,
    reportGenerated,
    completedIds,
    scoreRecords,
    exportRecords,
    alarmRecords,
    logs,
    totalItemCount,
    completedCount,
    totalEarnedPoints,
    completionRate,
    moduleScores,
    totalScore: TOTAL_SCORE,
    demoAvailableMaxScore,
    addLog,
    checkDemoReady,
    resetDemo,
    enterPresentationMode,
    exitPresentationMode,
    markReportGenerated,
    getModuleState,
    clearAllDemoData,
    completeScoreItem,
    getScoreRecord,
    registerExport,
    registerAlarm,
    getModuleProgress,
    persist,
  };
});

import type { ScoreModule } from '@/data/scoreItems';
import { SCORE_MODULES, TOTAL_SCORE, getDemoAvailableMaxScore } from '@/data/scoreItems';
import { PLATFORM_META } from '@/data/platformMeta';
import type { OperationLog } from '@/stores/demo';
import type { TestRecord } from '@/stores/network';

export interface ScoreItemRecord {
  itemId: string;
  completedAt: string;
  evidence: string;
}

export interface ExportRecord {
  id: string;
  module: 'three-editor' | 'cad-editor' | 'network' | 'digital-twin';
  moduleLabel: string;
  exportType: string;
  fileName: string;
  detail: string;
  timestamp: string;
}

export interface AlarmRecord {
  id: string;
  level: 'critical' | 'warning' | 'info';
  source: string;
  message: string;
  wallSlot: string;
  handled: boolean;
  timestamp: string;
}

export interface BidReportPayload {
  meta: {
    title: string;
    projectCode: string;
    generatedAt: string;
    totalScore: number;
    earnedScore: number;
    demoAvailableMaxScore: number;
    completionRate: number;
  };
  platformMode?: {
    demoMode: boolean;
    adapterMode: string;
    buildStatus: string;
  };
  adapterIntegrationNotes?: Array<{ module: string; moduleId: string; points: string[] }>;
  modules: Array<{
    id: string;
    name: string;
    totalPoints: number;
    earnedPoints: number;
    items: Array<{
      id: string;
      title: string;
      description: string;
      points: number;
      completed: boolean;
      completedAt: string | null;
      evidence: string;
    }>;
  }>;
  operationLogs: OperationLog[];
  exportRecords: {
    threeD: ExportRecord[];
    cad: ExportRecord[];
    network: ExportRecord[];
    digitalTwin?: ExportRecord[];
  };
  networkTests: TestRecord[];
  alarmRecords: AlarmRecord[];
}

export function inferEvidenceFromLogs(itemId: string, logs: OperationLog[]): string {
  const rules: Record<string, (l: OperationLog) => boolean> = {
    '3d-scene-build-export': (l) =>
      l.module.includes('3D') && /场景|搭建|导出/.test(l.action + l.message),
    '3d-model-compress': (l) => l.module.includes('3D') && /压缩|模型/.test(l.action + l.message),
    '3d-logic-wiring': (l) => l.module.includes('3D') && /连线|逻辑|仿真/.test(l.action + l.message),
    '3d-custom-import-upload': (l) =>
      l.module.includes('3D') && /扩充|导入|上传/.test(l.action + l.message),
    'cad-offline-deploy': (l) =>
      l.module === 'CAD 图纸' && /离线私有化|离线部署/.test(l.action + l.message),
    'cad-drawing-export': (l) =>
      l.module === 'CAD 图纸' && /直线|矩形|标注|绘制|PDF|导出/.test(l.action + l.message),
    'cad-device-library': (l) =>
      l.module === 'CAD 图纸' && /设备|设备库|添加设备/.test(l.action + l.message),
    'cad-symbol-rules': (l) =>
      l.module === 'CAD 图纸' && /图例|连线校验|规则/.test(l.action + l.message),
    'net-topology-isolation': (l) =>
      l.module === '虚实组网' && /逻辑隔离|跨组|组网方案/.test(l.action + l.message),
    'net-public-private-communication': (l) =>
      l.module === '虚实组网' && /公网|内网|上传|中转/.test(l.action + l.message),
    'net-stability-recovery': (l) =>
      l.module === '虚实组网' && /稳定|恢复|断连/.test(l.action + l.message),
    'net-exclusive-permission': (l) =>
      l.module === '虚实组网' && /独占|权限隔离|设备独占/.test(l.action + l.message),
    'twin-video-wall-keyboard': (l) =>
      l.module.includes('孪生') && /电视墙|键盘|设备操作/.test(l.action + l.message),
    'twin-alarm-wall-record': (l) =>
      l.module.includes('孪生') && /报警上墙|报警记录/.test(l.action + l.message),
    'twin-core-control': (l) =>
      l.module.includes('孪生') && /核心操控|电视墙|键盘/.test(l.action + l.message),
  };
  const match = logs.find(rules[itemId] ?? (() => false));
  return match ? `${match.action}：${match.message}` : '暂无关联操作记录';
}

export function buildReportPayload(
  completedIds: string[],
  scoreRecords: ScoreItemRecord[],
  logs: OperationLog[],
  exportRecords: ExportRecord[],
  networkTests: TestRecord[],
  alarmRecords: AlarmRecord[],
): BidReportPayload {
  const earnedScore = SCORE_MODULES.reduce(
    (sum, mod) =>
      sum +
      mod.items
        .filter((i) => completedIds.includes(i.id))
        .reduce((s, i) => s + i.points, 0),
    0,
  );

  return {
    meta: {
      title: PLATFORM_META.title,
      projectCode: PLATFORM_META.projectCode,
      generatedAt: new Date().toISOString(),
      totalScore: TOTAL_SCORE,
      earnedScore,
      demoAvailableMaxScore: getDemoAvailableMaxScore(),
      completionRate: Math.round((earnedScore / TOTAL_SCORE) * 100),
    },
    modules: SCORE_MODULES.map((mod) =>
      buildModuleSection(mod, completedIds, scoreRecords, logs),
    ),
    operationLogs: logs,
    exportRecords: {
      threeD: exportRecords.filter((r) => r.module === 'three-editor'),
      cad: exportRecords.filter((r) => r.module === 'cad-editor'),
      network: exportRecords.filter((r) => r.module === 'network'),
      digitalTwin: exportRecords.filter((r) => r.module === 'digital-twin'),
    },
    networkTests,
    alarmRecords,
  };
}

function buildModuleSection(
  mod: ScoreModule,
  completedIds: string[],
  scoreRecords: ScoreItemRecord[],
  logs: OperationLog[],
) {
  const items = mod.items.map((item) => {
    const rec = scoreRecords.find((r) => r.itemId === item.id);
    const completed = completedIds.includes(item.id);
    return {
      id: item.id,
      title: item.title,
      description: item.description,
      points: item.points,
      completed,
      completedAt: rec?.completedAt ?? null,
      evidence: rec?.evidence ?? (completed ? inferEvidenceFromLogs(item.id, logs) : '—'),
    };
  });
  return {
    id: mod.id,
    name: mod.name,
    totalPoints: mod.totalPoints,
    earnedPoints: items.filter((i) => i.completed).reduce((s, i) => s + i.points, 0),
    items,
  };
}

export function reportToMarkdown(payload: BidReportPayload): string {
  const { meta } = payload;
  const lines: string[] = [];

  lines.push('# 招标现场演示验收报告', '');
  lines.push(`> **项目名称**：${meta.title}`);
  lines.push(`> **项目编号**：${meta.projectCode}`);
  lines.push(`> **报告生成时间**：${new Date(meta.generatedAt).toLocaleString('zh-CN')}`, '');
  lines.push('---', '');
  lines.push('## 一、评分完成情况总览', '');
  lines.push('| 指标 | 数值 |', '|------|------|');
  lines.push(`| 招标总分 | ${meta.totalScore} 分 |`);
  lines.push(`| 当前得分 | **${meta.earnedScore} 分** |`);
  lines.push(`| 可演示得分上限 | ${meta.demoAvailableMaxScore} / ${meta.totalScore} 分 |`);
  lines.push(`| 完成率 | ${meta.completionRate}% |`);
  const doneItems = payload.modules.reduce((s, m) => s + m.items.filter((i) => i.completed).length, 0);
  const totalItems = payload.modules.reduce((s, m) => s + m.items.length, 0);
  lines.push(`| 已完成评分子项 | ${doneItems} / ${totalItems} |`, '');

  if (payload.platformMode) {
    lines.push('### 平台运行模式', '');
    lines.push('| 字段 | 值 |', '|------|------|');
    lines.push(`| demoMode | ${payload.platformMode.demoMode} |`);
    lines.push(`| adapterMode | ${payload.platformMode.adapterMode} |`);
    lines.push(`| buildStatus | ${payload.platformMode.buildStatus} |`, '');
  }

  lines.push('## 二、分模块评分验收明细', '');
  for (const mod of payload.modules) {
    lines.push(`### ${mod.name}（${mod.earnedPoints}/${mod.totalPoints} 分）`, '');
    lines.push('| 评分项 | 分值 | 状态 | 完成时间 | 操作证据 |');
    lines.push('|--------|------|------|----------|----------|');
    for (const item of mod.items) {
      const status = item.completed ? '✅ 已完成' : '⬜ 未完成';
      const time = item.completedAt ? new Date(item.completedAt).toLocaleString('zh-CN') : '—';
      lines.push(`| ${item.title} | ${item.points} | ${status} | ${time} | ${item.evidence} |`);
    }
    lines.push('', `*${SCORE_MODULES.find((m) => m.id === mod.id)?.description}*`, '');
  }

  lines.push('## 三、模块导出与测试证据', '');
  lines.push('### 3.1 3D 编辑器导出记录');
  lines.push(...formatExports(payload.exportRecords.threeD, '暂无 3D 导出记录'), '');
  lines.push('### 3.2 CAD 工程图纸导出记录');
  lines.push(...formatExports(payload.exportRecords.cad, '暂无 CAD 导出记录'), '');
  lines.push('### 3.3 数字孪生导出记录');
  lines.push(...formatExports(payload.exportRecords.digitalTwin ?? [], '暂无数字孪生导出记录'), '');
  lines.push('### 3.4 组网测试记录');
  if (payload.networkTests.length) {
    lines.push('| 时间 | 测试类型 | 结果 | 指标 |', '|------|----------|------|------|');
    for (const t of payload.networkTests) {
      const metrics = Object.entries(t.metrics).map(([k, v]) => `${k}=${v}`).join(', ');
      lines.push(`| ${new Date(t.timestamp).toLocaleString('zh-CN')} | ${t.testType} | ${t.summary} | ${metrics} |`);
    }
  } else {
    lines.push('- 暂无组网测试记录');
  }
  lines.push('');
  lines.push('### 3.5 数字孪生报警记录');
  if (payload.alarmRecords.length) {
    lines.push('| 时间 | 级别 | 来源 | 内容 | 上墙 | 处置 |', '|------|------|------|------|------|------|');
    for (const a of payload.alarmRecords) {
      lines.push(`| ${new Date(a.timestamp).toLocaleString('zh-CN')} | ${a.level} | ${a.source} | ${a.message} | ${a.wallSlot} | ${a.handled ? '已处置' : '待处置'} |`);
    }
  } else {
    lines.push('- 暂无数字孪生报警记录');
  }
  const twin = (payload as BidReportPayload & { digitalTwin?: { evidenceRecords: Array<{ category: string; summary: string; timestamp: string }>; syncLatencyMs: number; camerasOnWall: number } }).digitalTwin;
  if (twin) {
    lines.push('');
    lines.push('### 3.6 数字孪生证据汇总');
    lines.push(`- 上墙路数：${twin.camerasOnWall}`);
    lines.push(`- 同步延迟：${twin.syncLatencyMs}ms`);
    if (twin.evidenceRecords?.length) {
      lines.push('| 时间 | 类别 | 摘要 |', '|------|------|------|');
      for (const ev of twin.evidenceRecords.slice(0, 20)) {
        lines.push(`| ${new Date(ev.timestamp).toLocaleString('zh-CN')} | ${ev.category} | ${ev.summary} |`);
      }
    } else {
      lines.push('- 暂无孪生证据记录');
    }
  }
  lines.push('');

  if (payload.adapterIntegrationNotes?.length) {
    lines.push('## 五、风险与后续真实接入说明', '');
    for (const section of payload.adapterIntegrationNotes) {
      lines.push(`### ${section.module}`, '');
      for (const p of section.points) {
        lines.push(`- ${p}`);
      }
      lines.push('');
    }
  }

  lines.push('## 六、完整操作日志', '');
  lines.push('| 时间 | 模块 | 操作 | 状态 | 结果 |', '|------|------|------|------|------|');
  for (const log of payload.operationLogs) {
    lines.push(`| ${new Date(log.timestamp).toLocaleString('zh-CN')} | ${log.module} | ${log.action} | ${log.status} | ${log.message} |`);
  }
  lines.push('', '---', '', '*本报告由演示平台离线自动生成，用于招标现场验收。*');

  return lines.join('\n');
}

function formatExports(records: ExportRecord[], empty: string): string[] {
  if (!records.length) return [`- ${empty}`];
  return records.map((r) => `- \`${new Date(r.timestamp).toLocaleString('zh-CN')}\` **${r.fileName}** — ${r.detail}`);
}

export function downloadText(content: string, fileName: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

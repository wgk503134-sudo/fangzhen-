import { SCORE_MODULES } from '@/data/scoreItems';
import type { ExportRecord } from '@/utils/reportExport';
import type { OperationLog } from '@/stores/demo';

export type ModuleDemoState = 'not_started' | 'in_progress' | 'completed' | 'evidence_generated';

const MODULE_LOG_KEYWORDS: Record<string, string[]> = {
  'three-editor': ['3D', '3d'],
  'cad-editor': ['CAD'],
  network: ['组网', '虚实'],
  'digital-twin': ['孪生', '数字孪生'],
};

function moduleHasActivity(moduleId: string, logs: OperationLog[], completedIds: string[]): boolean {
  const mod = SCORE_MODULES.find((m) => m.id === moduleId);
  if (!mod) return false;
  const anyDone = mod.items.some((i) => completedIds.includes(i.id));
  if (anyDone) return true;
  const keywords = MODULE_LOG_KEYWORDS[moduleId] ?? [];
  return logs.some((l) => keywords.some((k) => l.module.includes(k)));
}

function moduleHasEvidence(
  moduleId: string,
  exportRecords: ExportRecord[],
  networkTestCount: number,
  twinEvidenceCount: number,
): boolean {
  if (exportRecords.some((r) => r.module === moduleId)) return true;
  if (moduleId === 'network' && networkTestCount > 0) return true;
  if (moduleId === 'digital-twin' && twinEvidenceCount > 0) return true;
  return false;
}

export function getModuleDemoState(
  moduleId: string,
  completedIds: string[],
  exportRecords: ExportRecord[],
  logs: OperationLog[],
  networkTestCount = 0,
  twinEvidenceCount = 0,
): ModuleDemoState {
  const mod = SCORE_MODULES.find((m) => m.id === moduleId);
  if (!mod) return 'not_started';

  const doneCount = mod.items.filter((i) => completedIds.includes(i.id)).length;
  const total = mod.items.length;
  const hasEvidence = moduleHasEvidence(moduleId, exportRecords, networkTestCount, twinEvidenceCount);
  const hasActivity = moduleHasActivity(moduleId, logs, completedIds);

  if (doneCount === total && hasEvidence) return 'evidence_generated';
  if (doneCount === total) return 'completed';
  if (hasActivity) return 'in_progress';
  return 'not_started';
}

export function getNextRoute(currentPath: string): string | null {
  const idx = DEMO_FLOW_INDEX(currentPath);
  if (idx < 0 || idx >= DEMO_FLOW_ROUTES.length - 1) return null;
  return DEMO_FLOW_ROUTES[idx + 1];
}

export const DEMO_FLOW_ROUTES = [
  '/dashboard',
  '/three-editor',
  '/cad-editor',
  '/network',
  '/digital-twin',
  '/report',
] as const;

function DEMO_FLOW_INDEX(path: string): number {
  return DEMO_FLOW_ROUTES.indexOf(path as (typeof DEMO_FLOW_ROUTES)[number]);
}

export function getModuleIdFromRoute(path: string): string | null {
  if (path === '/report') return 'report';
  const mod = SCORE_MODULES.find((m) => m.route === path);
  return mod?.id ?? null;
}

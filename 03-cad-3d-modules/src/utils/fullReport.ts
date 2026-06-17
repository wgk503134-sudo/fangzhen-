import { buildReportPayload, reportToMarkdown, downloadText } from '@/utils/reportExport';
import { ADAPTER_INTEGRATION_NOTES, PLATFORM_MODE } from '@/data/adapterNotes';
import type { ScoreItemRecord, ExportRecord, AlarmRecord } from '@/utils/reportExport';
import type { OperationLog } from '@/stores/demo';
import type { TestRecord } from '@/stores/network';

export interface DigitalTwinReportSlice {
  wallLayout: string;
  camerasOnWall: number;
  syncLatencyMs: number;
  scoreFlags: Record<string, unknown>;
  evidenceRecords: Array<{ category: string; summary: string; timestamp: string; detail?: Record<string, unknown> }>;
  keyboardActions: unknown[];
  presets: unknown[];
  cruiseConfig: unknown;
  trackRecords: Array<{ id: string; name: string; pointCount: number }>;
  alarms: unknown[];
  alarmFilters: unknown;
  replayState: unknown;
}

export interface ExtendedReportPayload extends ReturnType<typeof buildReportPayload> {
  platformMode: typeof PLATFORM_MODE;
  adapterIntegrationNotes: typeof ADAPTER_INTEGRATION_NOTES;
  digitalTwin?: DigitalTwinReportSlice;
  reportMeta?: {
    markdownFileName?: string;
    jsonFileName?: string;
    generatedAt: string;
  };
}

export function buildExtendedReportPayload(
  completedIds: string[],
  scoreRecords: ScoreItemRecord[],
  logs: OperationLog[],
  exportRecords: ExportRecord[],
  networkTests: TestRecord[],
  alarmRecords: AlarmRecord[],
  digitalTwin?: DigitalTwinReportSlice,
): ExtendedReportPayload {
  const base = buildReportPayload(
    completedIds,
    scoreRecords,
    logs,
    exportRecords,
    networkTests,
    alarmRecords,
  );
  return {
    ...base,
    platformMode: PLATFORM_MODE,
    adapterIntegrationNotes: ADAPTER_INTEGRATION_NOTES,
    digitalTwin,
    exportRecords: {
      ...base.exportRecords,
      digitalTwin: exportRecords.filter((r) => r.module === 'digital-twin'),
    },
  };
}

export function generateFullAcceptanceReport(
  completedIds: string[],
  scoreRecords: ScoreItemRecord[],
  logs: OperationLog[],
  exportRecords: ExportRecord[],
  networkTests: TestRecord[],
  alarmRecords: AlarmRecord[],
  digitalTwin?: DigitalTwinReportSlice,
): { mdFile: string; jsonFile: string; payload: ExtendedReportPayload } {
  const payload = buildExtendedReportPayload(
    completedIds,
    scoreRecords,
    logs,
    exportRecords,
    networkTests,
    alarmRecords,
    digitalTwin,
  );
  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const mdFile = `招标演示验收报告_${ts}.md`;
  const jsonFile = `招标演示验收报告_${ts}.json`;

  downloadText(reportToMarkdown(payload), mdFile, 'text/markdown;charset=utf-8');
  downloadText(JSON.stringify({ ...payload, reportMeta: { markdownFileName: mdFile, jsonFileName: jsonFile, generatedAt: new Date().toISOString() } }, null, 2), jsonFile, 'application/json');

  return { mdFile, jsonFile, payload };
}

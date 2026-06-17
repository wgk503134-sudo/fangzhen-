import { downloadText } from '@/utils/reportExport';

export function downloadJsonBlob(data: unknown, fileName: string) {
  downloadText(JSON.stringify(data, null, 2), fileName, 'application/json;charset=utf-8');
}

export function genTwinTimestamp() {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

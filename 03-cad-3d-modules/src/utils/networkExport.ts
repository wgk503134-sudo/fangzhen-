import type { TestRecord } from '@/stores/network';

export function exportNetworkTestRecords(records: TestRecord[]): {
  fileName: string;
  blob: Blob;
} {
  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `组网测试记录_${ts}.json`;
  const payload = {
    exportedAt: new Date().toISOString(),
    platform: '安防虚拟仿真组网演示平台',
    totalTests: records.length,
    passCount: records.filter((r) => r.status === 'pass').length,
    records,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  return { fileName, blob };
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

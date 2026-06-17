/** 生成精确字节长度的演示版 GLB 占位二进制（含 glTF 2.0 魔数与长度字段） */
export function buildDemoGlbBytes(exactSize: number): Uint8Array {
  const size = Math.max(exactSize, 32);
  const buf = new Uint8Array(size);
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  // magic "glTF"
  buf[0] = 0x67;
  buf[1] = 0x6c;
  buf[2] = 0x54;
  buf[3] = 0x46;
  // version 2
  view.setUint32(4, 2, true);
  // total length
  view.setUint32(8, size, true);
  const marker = new TextEncoder().encode('SEC-SIM-DEMO-GLB-PLACEHOLDER');
  buf.set(marker.subarray(0, Math.min(marker.length, size - 12)), 12);
  return buf;
}

export function buildDemoGlbBlob(exactSize: number): Blob {
  const bytes = buildDemoGlbBytes(exactSize);
  return new Blob([new Uint8Array(bytes)], { type: 'model/gltf-binary' });
}

export function formatGlbTimestamp(date = new Date()): string {
  return date.toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

export function formatLoadTimeSec(ms: number): string {
  return (ms / 1000).toFixed(2);
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

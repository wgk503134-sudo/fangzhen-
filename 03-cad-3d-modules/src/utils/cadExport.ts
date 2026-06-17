import type { CadElement } from '@/stores/cad';
import { buildCadSvgString, CAD_SVG_WIDTH, CAD_SVG_HEIGHT } from '@/utils/cadSvgBuilder';

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

function textBytes(s: string): Uint8Array {
  return new TextEncoder().encode(s);
}

async function svgToPng(svg: string, width: number, height: number): Promise<Uint8Array> {
  const scale = 3;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建 Canvas 上下文');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const img = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('SVG 渲染失败'));
      img.src = url;
    });
    if (img.decode) {
      await img.decode();
    }
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  } finally {
    URL.revokeObjectURL(url);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG 编码失败'))), 'image/png');
  });
  return new Uint8Array(await blob.arrayBuffer());
}

async function pngToFlateRgb(pngBytes: Uint8Array, width: number, height: number): Promise<Uint8Array> {
  const blob = new Blob([pngBytes.slice()], { type: 'image/png' });
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 不可用');
  ctx.drawImage(bitmap, 0, 0, width, height);
  const { data } = ctx.getImageData(0, 0, width, height);
  const rgb = new Uint8Array(width * height * 3);
  for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
    rgb[j] = data[i];
    rgb[j + 1] = data[i + 1];
    rgb[j + 2] = data[i + 2];
  }
  if (typeof CompressionStream !== 'undefined') {
    const stream = new CompressionStream('deflate');
    const writer = stream.writable.getWriter();
    void writer.write(rgb);
    void writer.close();
    const compressed = await new Response(stream.readable).arrayBuffer();
    return new Uint8Array(compressed);
  }
  return rgb;
}

/** PNG 嵌入 PDF（无损 RGB Flate，A4 横向） */
async function buildPdfFromPngSafe(png: Uint8Array, imgW: number, imgH: number): Promise<Uint8Array> {
  const flateRgb = await pngToFlateRgb(png, imgW, imgH);
  const pageW = 842;
  const pageH = 595;
  const margin = 20;
  const titleH = 18;
  const maxW = pageW - margin * 2;
  const maxH = pageH - margin * 2 - titleH;
  const scale = Math.min(maxW / imgW, maxH / imgH);
  const drawW = Math.round(imgW * scale * 100) / 100;
  const drawH = Math.round(imgH * scale * 100) / 100;
  const drawX = Math.round(((pageW - drawW) / 2) * 100) / 100;
  const drawY = Math.round((pageH - margin - titleH - drawH) * 100) / 100;
  const contentStream = `q\n${drawW} 0 0 ${drawH} ${drawX} ${drawY} cm\n/Im1 Do\nQ\n`;

  const obj1 = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  const obj2 = '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n';
  const obj3 =
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] ` +
    `/Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`;
  const obj4Head =
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} ` +
    `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${flateRgb.length} >>\nstream\n`;
  const obj4Tail = '\nendstream\nendobj\n';
  const obj5 =
    `5 0 obj\n<< /Length ${textBytes(contentStream).length} >>\nstream\n${contentStream}endstream\nendobj\n`;

  const header = textBytes('%PDF-1.4\n');
  const b1 = textBytes(obj1);
  const b2 = textBytes(obj2);
  const b3 = textBytes(obj3);
  const b4h = textBytes(obj4Head);
  const b4t = textBytes(obj4Tail);
  const b5 = textBytes(obj5);

  const o1 = header.length;
  const o2 = o1 + b1.length;
  const o3 = o2 + b2.length;
  const o4 = o3 + b3.length;
  const o5 = o4 + b4h.length + flateRgb.length + b4t.length;
  const offsets = [0, o1, o2, o3, o4, o5];
  const body = concatBytes(header, b1, b2, b3, b4h, flateRgb, b4t, b5);
  let xref = 'xref\n0 6\n0000000000 65535 f \n';
  for (let i = 1; i <= 5; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xref += `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${body.length}\n%%EOF\n`;
  return concatBytes(body, textBytes(xref));
}

export async function exportCadToPdf(
  elements: CadElement[],
  layers: { id: string; name: string; visible: boolean }[],
): Promise<{ fileName: string; blob: Blob; svgBlob: Blob; elementCount: number }> {
  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `CAD工程图纸_${ts}.pdf`;
  const svg = buildCadSvgString(elements, layers);
  const scale = 3;
  const png = await svgToPng(svg, CAD_SVG_WIDTH, CAD_SVG_HEIGHT);
  const pdfBytes = await buildPdfFromPngSafe(png, CAD_SVG_WIDTH * scale, CAD_SVG_HEIGHT * scale);
  return {
    fileName,
    blob: new Blob([pdfBytes.slice()], { type: 'application/pdf' }),
    svgBlob: new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
    elementCount: elements.length,
  };
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

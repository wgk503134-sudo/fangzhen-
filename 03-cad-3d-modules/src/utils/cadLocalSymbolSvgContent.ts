import {
  computeLocalSymbolLayout,
  getLocalCadSymbol,
  localSymbolSvgUrl,
} from '@/data/cadLocalSymbolLibrary';

/** 本地工程图例 SVG 原文（构建时打包，导出/内嵌用） */
const symbolRawModules = import.meta.glob<string>(
  '../../public/images/devices/cad_local_symbol_library/symbols/svg/*.svg',
  { query: '?raw', import: 'default', eager: true },
);

const symbolRawByFile = new Map<string, string>();
for (const [path, content] of Object.entries(symbolRawModules)) {
  const file = path.split('/').pop();
  if (file) symbolRawByFile.set(file, content);
}

export interface DeviceSymbolLayout {
  url: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function getDeviceSymbolLayout(symbolType: string): DeviceSymbolLayout | null {
  const symbol = getLocalCadSymbol(symbolType);
  if (!symbol) return null;
  const layout = computeLocalSymbolLayout(symbol);
  return {
    url: localSymbolSvgUrl(symbol.svgPath),
    x: layout.x,
    y: layout.y,
    w: layout.w,
    h: layout.h,
  };
}

export function getSymbolSvgRaw(svgPath: string): string | undefined {
  const file = svgPath.split('/').pop();
  return file ? symbolRawByFile.get(file) : undefined;
}

/** 导出 SVG/PDF 用 data URI，避免 blob 加载外部 href 失败 */
export function symbolSvgDataUri(symbolType: string): string | null {
  const symbol = getLocalCadSymbol(symbolType);
  if (!symbol) return null;
  const raw = getSymbolSvgRaw(symbol.svgPath);
  if (!raw) return null;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(raw)}`;
}

export function deviceSymbolImageSvg(
  devX: number,
  devY: number,
  symbolType: string,
  deviceName: string,
): string {
  const layout = getDeviceSymbolLayout(symbolType);
  const dataUri = symbolSvgDataUri(symbolType);
  if (!layout || !dataUri) return '';

  const safeName = deviceName
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return `<g transform="translate(${devX}, ${devY})"><image xlink:href="${dataUri}" href="${dataUri}" x="${layout.x.toFixed(2)}" y="${layout.y.toFixed(2)}" width="${layout.w.toFixed(2)}" height="${layout.h.toFixed(2)}" preserveAspectRatio="xMidYMid meet"/><text x="24" y="56" fill="#546e7a" font-size="8" text-anchor="middle">${safeName}</text></g>`;
}

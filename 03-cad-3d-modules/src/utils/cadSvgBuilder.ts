import type { CadElement, ConnectionEl, DeviceEl } from '@/stores/cad';
import { CONNECTION_TYPE_COLOR } from '@/data/cadDevices';
import { buildAllCadConnectionPaths } from '@/utils/cadCableTrayRouting';
import {
  buildConnectionDecor,
  connectionWireSvg,
} from '@/utils/cadConnectionDecor';
import { legendInnerSvg } from '@/utils/cadLegendSymbols';
import { deviceSymbolImageSvg, symbolSvgDataUri } from '@/utils/cadLocalSymbolSvgContent';
import { dimensionSvg } from '@/utils/cadDimension';

const W = 800;
const H = 540;

function connDash(type: string): string {
  if (type === 'power') return '8 4';
  if (type === 'coax') return '12 4 2 4';
  if (type === 'control') return '2 4';
  return 'none';
}

function escapeXml(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function elementSvg(
  el: CadElement,
  connectionPaths: Map<string, { x: number; y: number }[]>,
): string {
  if (el.type === 'line') {
    return `<line x1="${el.x1}" y1="${el.y1}" x2="${el.x2}" y2="${el.y2}" stroke="#90caf9" stroke-width="2"/>`;
  }
  if (el.type === 'rect') {
    const stroke = el.layerId === 'layer-frame' ? '#546e7a' : '#4fc3f7';
    const sw = el.layerId === 'layer-frame' ? 2 : 1.5;
    return `<rect x="${el.x}" y="${el.y}" width="${el.width}" height="${el.height}" fill="none" stroke="${stroke}" stroke-width="${sw}"/>`;
  }
  if (el.type === 'dimension') {
    return dimensionSvg(el.x1, el.y1, el.x2, el.y2, escapeXml(el.text));
  }
  if (el.type === 'device') {
    const dev = el as DeviceEl;
    if (dev.symbolType && symbolSvgDataUri(dev.symbolType)) {
      return deviceSymbolImageSvg(dev.x, dev.y, dev.symbolType, dev.name);
    }
    const gInner = legendInnerSvg(dev.legendStyle, dev.deviceType);
    return `<g transform="translate(${el.x}, ${el.y})">${gInner}
      <text x="24" y="56" fill="#546e7a" font-size="8" text-anchor="middle">${escapeXml(el.name)}</text>
    </g>`;
  }
  if (el.type === 'connection') {
    const conn = el as ConnectionEl;
    const path = connectionPaths.get(conn.id);
    if (!path || path.length < 2) return '';
    const color = CONNECTION_TYPE_COLOR[conn.connectionType];
    const dash = connDash(conn.connectionType);
    const decor = buildConnectionDecor(conn, path, color, dash);
    if (!decor) return '';
    return connectionWireSvg(path, color, dash, decor.opacity);
  }
  return '';
}

export function buildCadSvgString(
  elements: CadElement[],
  layers: { id: string; name: string; visible: boolean }[],
): string {
  const layerVisible = (layerId: string) => {
    const layer = layers.find((l) => l.id === layerId);
    return layer?.visible ?? true;
  };

  const connectionPaths = buildAllCadConnectionPaths(elements);

  const body = elements
    .filter((el) => layerVisible(el.layerId))
    .map((el) => elementSvg(el, connectionPaths))
    .join('\n');

  const title = escapeXml(`安防 CAD 工程图 · ${new Date().toLocaleString('zh-CN')}`);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e0e0e0" stroke-width="0.5"/>
    </pattern>
  </defs>
  <rect width="${W}" height="${H}" fill="#ffffff"/>
  <rect width="${W}" height="${H}" fill="url(#grid)"/>
  ${body}
  <text x="12" y="20" fill="#546e7a" font-size="11">${title}</text>
</svg>`;
}

export const CAD_SVG_WIDTH = W;
export const CAD_SVG_HEIGHT = H;

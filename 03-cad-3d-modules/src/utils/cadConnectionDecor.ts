import type { ConnectionEl, DeviceEl, LineEl } from '@/stores/cad';
import { CONNECTION_TYPE_COLOR, CONNECTION_TYPE_LABEL } from '@/data/cadDevices';
import { formatDimensionText } from '@/utils/cadDimension';

export interface CadPoint {
  x: number;
  y: number;
}

export interface CadConnectionDecor {
  connectionId: string;
  path: CadPoint[];
  color: string;
  dash: string;
  opacity: number;
  compliant: boolean;
}

function formatPort(portType: string): string {
  const map: Record<string, string> = {
    eth: 'RJ45',
    lan: 'LAN',
    power: '电源',
    power_in: '入电',
    power_out: '出电',
    control: '控制',
    alarm: '报警',
    coax: '同轴',
  };
  return map[portType] ?? portType;
}

export function buildConnectionDecor(
  conn: ConnectionEl,
  path: CadPoint[],
  color: string,
  dash: string,
): CadConnectionDecor | null {
  if (path.length < 2) return null;

  return {
    connectionId: conn.id,
    path,
    color,
    dash,
    opacity: conn.compliant ? 1 : 0.65,
    compliant: conn.compliant,
  };
}

export interface ConnectionDetailInfo {
  wireKind: 'device-connection';
  panelTitle: string;
  connectionId: string;
  fromName: string;
  toName: string;
  fromPort: string;
  toPort: string;
  connectionTypeLabel: string;
  pathModeLabel: string;
  compliant: boolean;
  statusText: string;
  color: string;
}

export interface DrawnLineDetailInfo {
  wireKind: 'drawn-line';
  panelTitle: string;
  elementId: string;
  lengthLabel: string;
  startLabel: string;
  endLabel: string;
  layerName: string;
  color: string;
}

export type WirePanelInfo = ConnectionDetailInfo | DrawnLineDetailInfo;

export function buildConnectionDetail(
  from: DeviceEl,
  to: DeviceEl,
  conn: ConnectionEl,
): ConnectionDetailInfo {
  return {
    wireKind: 'device-connection',
    panelTitle: '设备间连线',
    connectionId: conn.id,
    fromName: from.name,
    toName: to.name,
    fromPort: conn.fromPortType ? formatPort(conn.fromPortType) : '—',
    toPort: conn.toPortType ? formatPort(conn.toPortType) : '—',
    connectionTypeLabel: CONNECTION_TYPE_LABEL[conn.connectionType],
    pathModeLabel: conn.pathMode === 'tray' ? '沿桥架 / 线槽' : '直连',
    compliant: conn.compliant,
    statusText: conn.compliant ? '规则校验通过' : conn.label || '不合规',
    color: CONNECTION_TYPE_COLOR[conn.connectionType],
  };
}

export function buildDrawnLineDetail(line: LineEl, layerName: string): DrawnLineDetailInfo {
  return {
    wireKind: 'drawn-line',
    panelTitle: '手绘直线',
    elementId: line.id,
    lengthLabel: formatDimensionText(line.x1, line.y1, line.x2, line.y2),
    startLabel: `(${line.x1}, ${line.y1})`,
    endLabel: `(${line.x2}, ${line.y2})`,
    layerName,
    color: '#90caf9',
  };
}

/** 画布 / 导出：仅绘制连线路径，不含标注 */
export function connectionWireSvg(
  path: CadPoint[],
  color: string,
  dash: string,
  opacity: number,
): string {
  if (path.length < 2) return '';
  const points = path.map((p) => `${p.x},${p.y}`).join(' ');
  return `<polyline points="${points}" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="${dash}" opacity="${opacity}"/>`;
}

import cadSymbolLibraryData from '../../public/images/devices/cad_local_symbol_library/cad-symbol-library.json';

export const LOCAL_SYMBOL_BASE = '/images/devices/cad_local_symbol_library';
export const LOCAL_SYMBOL_CANVAS = 48;

export interface SymbolPortHotspot {
  portType: string;
  label: string;
  cx: number;
  cy: number;
}

export interface LocalCadPort {
  id: string;
  name: string;
  type: string;
  x: number;
  y: number;
  allowedCableTypes: string[];
}

export interface LocalCadSymbol {
  symbolType: string;
  name: string;
  label: string;
  category: string;
  svgPath: string;
  defaultWidth: number;
  defaultHeight: number;
  ports: LocalCadPort[];
}

export interface LocalDeviceLibraryItem {
  id: string;
  name: string;
  category: string;
  symbolType: string;
  description?: string;
}

const library = cadSymbolLibraryData as {
  cadSymbols: LocalCadSymbol[];
  deviceLibrary: LocalDeviceLibraryItem[];
};

export const localCadSymbols = library.cadSymbols;
export const localDeviceLibrary = library.deviceLibrary;

/** 画布 48×48 图例区内嵌本地 SVG 的布局 */

const DEVICE_ID_MAP: Record<string, string> = {
  'cam-bullet-01': 'dev-ipc-bullet',
  'cam-dome-01': 'dev-ipc-dome',
  'nvr-01': 'dev-nvr-16',
  'access-controller-01': 'dev-access',
  'card-reader-01': 'dev-card-reader',
  'electric-lock-01': 'dev-electric-lock',
  'exit-button-01': 'dev-exit-button',
  'intercom-door-01': 'dev-intercom-outdoor',
  'intercom-indoor-01': 'dev-intercom-indoor',
  'pir-01': 'dev-ir-detector',
  'alarm-siren-01': 'dev-siren',
  'alarm-panel-01': 'dev-alarm',
  'barrier-gate-01': 'dev-barrier',
  'lpr-camera-01': 'dev-lpr',
  'switch-01': 'dev-switch-poe',
  'power-supply-01': 'dev-power-box',
  'io-module-01': 'dev-io-module',
};

const SYMBOL_DEVICE_TYPE: Record<string, string> = {
  CCTV_CAMERA: 'IPC',
  DOME_CAMERA: 'IPC',
  NVR: 'NVR',
  ACCESS_CONTROLLER: 'ACCESS',
  CARD_READER: 'READER',
  ELECTRIC_LOCK: 'ELOCK',
  EXIT_BUTTON: 'EXIT',
  INTERCOM_DOOR: 'INTERCOM',
  INTERCOM_INDOOR: 'INTERCOM',
  PIR_DETECTOR: 'IR',
  ALARM_SIREN: 'SIREN',
  ALARM_PANEL: 'ALARM',
  BARRIER_GATE: 'BARRIER',
  LPR_CAMERA: 'LPR',
  NETWORK_SWITCH: 'SWITCH',
  POWER_SUPPLY: 'POWER',
  IO_MODULE: 'IO_MOD',
};

const SYMBOL_LEGEND_STYLE: Record<string, string> = {
  CCTV_CAMERA: 'camera',
  DOME_CAMERA: 'camera',
  NVR: 'recorder',
  ACCESS_CONTROLLER: 'access',
  CARD_READER: 'reader',
  ELECTRIC_LOCK: 'access',
  EXIT_BUTTON: 'reader',
  INTERCOM_DOOR: 'intercom',
  INTERCOM_INDOOR: 'intercom',
  PIR_DETECTOR: 'detector',
  ALARM_SIREN: 'siren',
  ALARM_PANEL: 'alarm',
  BARRIER_GATE: 'barrier',
  LPR_CAMERA: 'parking',
  NETWORK_SWITCH: 'switch',
  POWER_SUPPLY: 'power',
  IO_MODULE: 'power',
};

const CATEGORY_MAP: Record<string, string> = {
  视频监控类: '视频监控',
  门禁类: '出入口控制',
  访客对讲类: '访客对讲',
  入侵报警类: '入侵报警',
  停车场类: '停车场',
  网络辅助类: '网络传输',
};

const PHOTO_COLORS: Record<string, string> = {
  CCTV_CAMERA: '#455a64',
  DOME_CAMERA: '#546e7a',
  NVR: '#37474f',
  ACCESS_CONTROLLER: '#5d4037',
  CARD_READER: '#6d4c41',
  ELECTRIC_LOCK: '#795548',
  EXIT_BUTTON: '#8d6e63',
  INTERCOM_DOOR: '#455a64',
  INTERCOM_INDOOR: '#546e7a',
  PIR_DETECTOR: '#6a1b9a',
  ALARM_SIREN: '#c62828',
  ALARM_PANEL: '#b71c1c',
  BARRIER_GATE: '#33691e',
  LPR_CAMERA: '#1565c0',
  NETWORK_SWITCH: '#0d47a1',
  POWER_SUPPLY: '#4527a0',
  IO_MODULE: '#37474f',
};

const CABLE_TYPE_MAP: Record<string, 'network' | 'power' | 'coax' | 'control'> = {
  network: 'network',
  power: 'power',
  control: 'control',
  alarm: 'control',
  rs485: 'control',
  signal: 'control',
  video: 'coax',
};

export function getLocalCadSymbol(symbolType: string): LocalCadSymbol | undefined {
  return localCadSymbols.find((s) => s.symbolType === symbolType);
}

export function localSymbolSvgUrl(svgPath: string): string {
  return `${LOCAL_SYMBOL_BASE}/${svgPath.replace(/^\//, '')}`;
}

export function resolveLocalDeviceTemplateId(libraryItemId: string): string {
  return DEVICE_ID_MAP[libraryItemId] ?? `dev-${libraryItemId}`;
}

export function resolveDeviceTypeForSymbol(symbolType: string): string {
  return SYMBOL_DEVICE_TYPE[symbolType] ?? symbolType;
}

export function resolveLegendStyleForSymbol(symbolType: string): string {
  return SYMBOL_LEGEND_STYLE[symbolType] ?? 'camera';
}

export function resolveCategoryForLocal(category: string, symbolType: string): string {
  if (symbolType === 'POWER_SUPPLY' || symbolType === 'IO_MODULE') return '辅助设备';
  return CATEGORY_MAP[category] ?? category.replace(/类$/, '');
}

export function allowedConnectionsForSymbol(
  symbol: LocalCadSymbol,
): Array<'network' | 'power' | 'coax' | 'control'> {
  const set = new Set<'network' | 'power' | 'coax' | 'control'>();
  for (const port of symbol.ports) {
    for (const cable of port.allowedCableTypes) {
      const mapped = CABLE_TYPE_MAP[cable];
      if (mapped) set.add(mapped);
    }
  }
  return [...set];
}

export function mapLibraryPortToPlatform(port: LocalCadPort, deviceType: string): string {
  if (port.type === 'RJ45') return deviceType === 'SWITCH' ? 'lan' : 'eth';
  if (port.type.includes('POWER_IN')) return deviceType === 'POWER' ? 'power_in' : 'power';
  if (port.type.includes('POWER_OUT')) return 'power_out';
  if (port.type.includes('ALARM') || port.type === 'ZONE_IN') return 'alarm';
  if (port.type === 'RS485') return 'control';
  if (port.type === 'HDMI' || port.type.includes('VIDEO')) return 'coax';
  return 'control';
}

export function computeLocalSymbolLayout(symbol: LocalCadSymbol) {
  const scale = Math.min(
    LOCAL_SYMBOL_CANVAS / symbol.defaultWidth,
    (LOCAL_SYMBOL_CANVAS - 4) / symbol.defaultHeight,
  );
  const w = symbol.defaultWidth * scale;
  const h = symbol.defaultHeight * scale;
  return {
    x: (LOCAL_SYMBOL_CANVAS - w) / 2,
    y: (LOCAL_SYMBOL_CANVAS - h) / 2,
    w,
    h,
    scale,
  };
}

export function localSymbolPortHotspots(
  symbolType: string,
  deviceType: string,
): SymbolPortHotspot[] {
  const symbol = getLocalCadSymbol(symbolType);
  if (!symbol) return [];

  const layout = computeLocalSymbolLayout(symbol);
  return symbol.ports.map((port) => ({
    portType: mapLibraryPortToPlatform(port, deviceType),
    label: port.name,
    cx: port.x * layout.scale + layout.x,
    cy: port.y * layout.scale + layout.y,
  }));
}

/** 连线校验用平台 portType（兼容旧复合 id） */
export function normalizePickedPortType(portType: string): string {
  const idx = portType.indexOf(':');
  return idx >= 0 ? portType.slice(0, idx) : portType;
}

export function legendImageInnerSvg(symbolType: string): string | null {
  const symbol = getLocalCadSymbol(symbolType);
  if (!symbol) return null;
  const url = localSymbolSvgUrl(symbol.svgPath);
  const layout = computeLocalSymbolLayout(symbol);
  return `<image href="${url}" x="${layout.x.toFixed(2)}" y="${layout.y.toFixed(2)}" width="${layout.w.toFixed(2)}" height="${layout.h.toFixed(2)}" preserveAspectRatio="xMidYMid meet"/>`;
}

export function buildLocalLibraryCatalogEntry(item: LocalDeviceLibraryItem) {
  const symbol = getLocalCadSymbol(item.symbolType);
  if (!symbol) return null;
  const deviceType = resolveDeviceTypeForSymbol(item.symbolType);
  return {
    id: resolveLocalDeviceTemplateId(item.id),
    name: item.name,
    category: resolveCategoryForLocal(item.category, item.symbolType),
    type: deviceType,
    symbolType: item.symbolType,
    photoColor: PHOTO_COLORS[item.symbolType] ?? '#455a64',
    imageUrl: localSymbolSvgUrl(symbol.svgPath),
    legendStyle: resolveLegendStyleForSymbol(item.symbolType),
    allowedConnections: allowedConnectionsForSymbol(symbol),
    legendLabel: `${symbol.label} · ${symbol.name}`,
  };
}

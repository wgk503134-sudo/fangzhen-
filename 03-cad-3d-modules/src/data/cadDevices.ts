/** 设备连线类型 */
export type ConnectionType = 'network' | 'power' | 'coax' | 'control';

import {
  buildLocalLibraryCatalogEntry,
  localDeviceLibrary,
} from '@/data/cadLocalSymbolLibrary';

/** 工程图例样式（无本地 SVG 时的回退） */
export type LegendStyle =
  | 'camera'
  | 'recorder'
  | 'access'
  | 'reader'
  | 'intercom'
  | 'alarm'
  | 'detector'
  | 'siren'
  | 'barrier'
  | 'parking'
  | 'switch'
  | 'power'
  | 'light'
  | 'tray';

/** 安防设备库条目 */
export interface CadDeviceTemplate {
  id: string;
  name: string;
  category: string;
  type: string;
  photoColor: string;
  /** 设备库缩略图 / 本地工程图例 SVG */
  imageUrl: string;
  /** 本地图例库 symbolType（有则画布渲染 SVG 图例） */
  symbolType?: string;
  legendStyle: LegendStyle;
  allowedConnections: ConnectionType[];
  legendLabel: string;
}

const LOCAL_CATALOG = localDeviceLibrary
  .map((item) => buildLocalLibraryCatalogEntry(item))
  .filter(Boolean)
  .map((entry) => ({
    ...entry!,
    legendStyle: entry!.legendStyle as LegendStyle,
  })) as CadDeviceTemplate[];

/** 本地图例库未覆盖、仍用内置矢量图例的设备 */
const BUILTIN_CATALOG: CadDeviceTemplate[] = [
  {
    id: 'dev-light',
    name: '补光灯',
    category: '辅助照明',
    type: 'LIGHT',
    photoColor: '#f9a825',
    imageUrl: '/images/devices/light.svg',
    legendStyle: 'light',
    allowedConnections: ['power', 'control'],
    legendLabel: '射线圆（照明图例）',
  },
  {
    id: 'dev-cable-tray',
    name: '弱电线槽',
    category: '辅助走线',
    type: 'CABLE_TRAY',
    photoColor: '#8d6e63',
    imageUrl: '/images/devices/cable-tray.svg',
    legendStyle: 'tray',
    allowedConnections: ['network', 'power', 'control'],
    legendLabel: '矩形桥架（线槽图例）',
  },
];

export const CAD_DEVICE_CATALOG: CadDeviceTemplate[] = [...LOCAL_CATALOG, ...BUILTIN_CATALOG];

export function getDeviceImageUrl(templateId: string): string | undefined {
  return CAD_DEVICE_CATALOG.find((d) => d.id === templateId)?.imageUrl;
}

export function getDeviceSymbolType(templateId: string): string | undefined {
  return CAD_DEVICE_CATALOG.find((d) => d.id === templateId)?.symbolType;
}

export const CONNECTION_TYPE_LABEL: Record<ConnectionType, string> = {
  network: '网线 / RJ45',
  power: '电源线',
  coax: '同轴视频',
  control: '控制信号',
};

export const CONNECTION_TYPE_COLOR: Record<ConnectionType, string> = {
  network: '#4fc3f7',
  power: '#ef5350',
  coax: '#ffa726',
  control: '#66bb6a',
};

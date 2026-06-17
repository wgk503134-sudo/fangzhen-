/** 3D 场景对象类别 */
export type ThreeObjectCategory = 'security' | 'rack' | 'auxiliary' | 'custom';

/** 内置模型模板 */
export interface ThreeModelTemplate {
  id: string;
  name: string;
  category: ThreeObjectCategory;
  type: string;
  color: string;
  /** fallback 场景中的几何标识 */
  shape: 'camera' | 'rack' | 'tray' | 'intercom' | 'access' | 'custom';
  defaultScale: { x: number; y: number; z: number };
}

export const THREE_MODEL_CATALOG: ThreeModelTemplate[] = [
  {
    id: 'mdl-ipc',
    name: '网络摄像机',
    category: 'security',
    type: 'IPC',
    color: '#4fc3f7',
    shape: 'camera',
    defaultScale: { x: 1, y: 1, z: 1 },
  },
  {
    id: 'mdl-access',
    name: '门禁主机',
    category: 'security',
    type: 'ACCESS',
    color: '#66bb6a',
    shape: 'access',
    defaultScale: { x: 1, y: 1.2, z: 0.6 },
  },
  {
    id: 'mdl-intercom',
    name: '访客对讲',
    category: 'security',
    type: 'INTERCOM',
    color: '#ffa726',
    shape: 'intercom',
    defaultScale: { x: 0.8, y: 1, z: 0.4 },
  },
  {
    id: 'mdl-rack',
    name: '标准台架',
    category: 'rack',
    type: 'RACK',
    color: '#78909c',
    shape: 'rack',
    defaultScale: { x: 2, y: 2.5, z: 1 },
  },
  {
    id: 'mdl-tray',
    name: '线槽',
    category: 'auxiliary',
    type: 'CABLE_TRAY',
    color: '#8d6e63',
    shape: 'tray',
    defaultScale: { x: 3, y: 0.2, z: 0.6 },
  },
  {
    id: 'mdl-power',
    name: '辅助电源箱',
    category: 'auxiliary',
    type: 'POWER',
    color: '#ab47bc',
    shape: 'access',
    defaultScale: { x: 0.6, y: 0.8, z: 0.4 },
  },
];

export const DEFAULT_LOGIC_RULES = [
  { id: 'logic-power', name: '供电线仿真', wireType: 'power', behavior: '通电后设备上电', enabled: true },
  { id: 'logic-net', name: '网线数据传输', wireType: 'network', behavior: 'TCP/IP 数据链路仿真', enabled: true },
  { id: 'logic-coax', name: '同轴视频链路', wireType: 'coax', behavior: '模拟 CVBS/HD-SDI 视频', enabled: true },
];

export const DEFAULT_TERMINAL_RULES = [
  {
    id: 'term-ipc-switch',
    fromType: 'IPC',
    toType: 'SWITCH',
    fromDeviceType: 'IPC',
    toDeviceType: 'SWITCH',
    fromPortType: 'eth',
    toPortType: 'lan',
    cableType: 'network',
    allowed: true,
    note: '网络摄像机[RJ45 网口] --网线--> 交换机[LAN 口]',
  },
  { id: 'term-access-power', fromType: 'ACCESS', toType: 'POWER', allowed: true, note: '门禁主机取电' },
  { id: 'term-intercom-switch', fromType: 'INTERCOM', toType: 'SWITCH', allowed: true, note: '对讲终端入网' },
];

export const DEFAULT_CABLE_TRAY_RULES = [
  { id: 'tray-main', name: '主线槽归置', routing: '沿台架顶部走线', capacity: 12, enabled: true },
  { id: 'tray-branch', name: '分支线槽', routing: '垂直下降至设备端子', capacity: 6, enabled: true },
];

export const WIRE_TYPES = [
  { value: 'network', label: '网线' },
  { value: 'power', label: '电源线' },
  { value: 'coax', label: '同轴线' },
  { value: 'control', label: '控制线' },
];

export function findModelTemplate(id: string) {
  return THREE_MODEL_CATALOG.find((m) => m.id === id);
}

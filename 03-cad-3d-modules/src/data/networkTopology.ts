/** 拓扑节点类型 */
export type TopologyNodeType =
  | 'cloud-platform'
  | 'wireguard'
  | 'demo-host'
  | 'switch'
  | 'ipc-hd'
  | 'ipc-std'
  | 'keyboard'
  | 'decoder'
  | 'videowall';

export interface TopologyNode {
  id: string;
  type: TopologyNodeType;
  label: string;
  x: number;
  y: number;
  groupId?: string;
}

export interface GroupDevice {
  id: string;
  name: string;
  type: string;
  ip: string;
  status: 'online' | 'offline' | 'busy';
  occupiedUser: string | null;
}

/** 6 组局域网设备分组（同交换机同网段，逻辑隔离） */
export interface NetworkGroup {
  id: string;
  name: string;
  groupIndex: number;
  subnet: string;
  gateway: string;
  color: string;
  devices: GroupDevice[];
}

export const TOPOLOGY_NODES: TopologyNode[] = [
  { id: 'n-cloud', type: 'cloud-platform', label: '公网平台', x: 400, y: 40 },
  { id: 'n-wg', type: 'wireguard', label: 'WireGuard\n公网服务器', x: 400, y: 120 },
  { id: 'n-host', type: 'demo-host', label: '演示主机', x: 280, y: 200 },
  { id: 'n-switch', type: 'switch', label: '实物交换机', x: 520, y: 200 },
  { id: 'n-ipc-hd', type: 'ipc-hd', label: '高速网络摄像机', x: 120, y: 320 },
  { id: 'n-ipc-std', type: 'ipc-std', label: '普通网络摄像机', x: 240, y: 320 },
  { id: 'n-kbd', type: 'keyboard', label: '网络键盘', x: 360, y: 320 },
  { id: 'n-dec', type: 'decoder', label: '解码器', x: 480, y: 320 },
  { id: 'n-wall', type: 'videowall', label: '4×3 虚拟电视墙', x: 640, y: 310 },
];

export const TOPOLOGY_LINKS: Array<{ from: string; to: string; type: 'wan' | 'vpn' | 'lan' | 'group' }> = [
  { from: 'n-cloud', to: 'n-wg', type: 'wan' },
  { from: 'n-wg', to: 'n-host', type: 'vpn' },
  { from: 'n-host', to: 'n-switch', type: 'lan' },
  { from: 'n-switch', to: 'n-ipc-hd', type: 'group' },
  { from: 'n-switch', to: 'n-ipc-std', type: 'group' },
  { from: 'n-switch', to: 'n-kbd', type: 'group' },
  { from: 'n-switch', to: 'n-dec', type: 'group' },
  { from: 'n-switch', to: 'n-wall', type: 'group' },
];

/** 6 组设备 — 逻辑隔离域 */
export const NETWORK_GROUPS: NetworkGroup[] = [
  {
    id: 'grp-1',
    name: '安防一组',
    groupIndex: 1,
    subnet: '192.168.101.0/24',
    gateway: '192.168.101.1',
    color: '#4fc3f7',
    devices: [
      { id: 'd1-ipc', name: '高速 IPC-01', type: 'IPC-HD', ip: '192.168.101.10', status: 'online', occupiedUser: '张三' },
      { id: 'd1-dec', name: '解码器-01', type: 'DECODER', ip: '192.168.101.20', status: 'online', occupiedUser: '张三' },
    ],
  },
  {
    id: 'grp-2',
    name: '安防二组',
    groupIndex: 2,
    subnet: '192.168.102.0/24',
    gateway: '192.168.102.1',
    color: '#66bb6a',
    devices: [
      { id: 'd2-ipc', name: '普通 IPC-02', type: 'IPC-STD', ip: '192.168.102.10', status: 'online', occupiedUser: '李四' },
      { id: 'd2-kbd', name: '网络键盘-02', type: 'KEYBOARD', ip: '192.168.102.30', status: 'online', occupiedUser: '李四' },
    ],
  },
  {
    id: 'grp-3',
    name: '安防三组',
    groupIndex: 3,
    subnet: '192.168.103.0/24',
    gateway: '192.168.103.1',
    color: '#ffa726',
    devices: [
      { id: 'd3-ipc-h', name: '高速 IPC-03', type: 'IPC-HD', ip: '192.168.103.11', status: 'online', occupiedUser: null },
      { id: 'd3-wall', name: '电视墙-03', type: 'VIDEOWALL', ip: '192.168.103.40', status: 'online', occupiedUser: null },
    ],
  },
  {
    id: 'grp-4',
    name: '安防四组',
    groupIndex: 4,
    subnet: '192.168.104.0/24',
    gateway: '192.168.104.1',
    color: '#ab47bc',
    devices: [
      { id: 'd4-ipc', name: '普通 IPC-04', type: 'IPC-STD', ip: '192.168.104.12', status: 'online', occupiedUser: '王五' },
    ],
  },
  {
    id: 'grp-5',
    name: '安防五组',
    groupIndex: 5,
    subnet: '192.168.105.0/24',
    gateway: '192.168.105.1',
    color: '#ef5350',
    devices: [
      { id: 'd5-dec', name: '解码器-05', type: 'DECODER', ip: '192.168.105.21', status: 'online', occupiedUser: null },
      { id: 'd5-kbd', name: '网络键盘-05', type: 'KEYBOARD', ip: '192.168.105.31', status: 'offline', occupiedUser: null },
    ],
  },
  {
    id: 'grp-6',
    name: '安防六组',
    groupIndex: 6,
    subnet: '192.168.106.0/24',
    gateway: '192.168.106.1',
    color: '#26c6da',
    devices: [
      { id: 'd6-ipc', name: '高速 IPC-06', type: 'IPC-HD', ip: '192.168.106.15', status: 'online', occupiedUser: '赵六' },
      { id: 'd6-wall', name: '电视墙-06', type: 'VIDEOWALL', ip: '192.168.106.41', status: 'online', occupiedUser: '赵六' },
    ],
  },
];

/** 6 组在拓扑底部的布局圆心 */
export const GROUP_POSITIONS: Record<string, { x: number; y: number }> = {
  'grp-1': { x: 100, y: 420 },
  'grp-2': { x: 220, y: 420 },
  'grp-3': { x: 340, y: 420 },
  'grp-4': { x: 460, y: 420 },
  'grp-5': { x: 580, y: 420 },
  'grp-6': { x: 700, y: 420 },
};

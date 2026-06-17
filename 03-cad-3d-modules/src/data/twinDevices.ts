/** 孪生摄像机 / 设备 */
export interface TwinCamera {
  id: string;
  name: string;
  type: 'IPC-HD' | 'IPC-STD' | 'PTZ' | 'DECODER';
  status: 'online' | 'offline' | 'alarm';
  ip: string;
  location: string;
  /** 模拟预览色 */
  previewColor: string;
}

export const TWIN_CAMERAS: TwinCamera[] = [
  { id: 'cam-01', name: '大厅入口 IPC', type: 'IPC-HD', status: 'online', ip: '192.168.10.11', location: '一层大厅', previewColor: '#1565c0' },
  { id: 'cam-02', name: '停车场 IPC', type: 'IPC-STD', status: 'online', ip: '192.168.10.12', location: '地下停车场', previewColor: '#00838f' },
  { id: 'cam-03', name: '周界 PTZ', type: 'PTZ', status: 'online', ip: '192.168.10.13', location: '东侧周界', previewColor: '#6a1b9a' },
  { id: 'cam-04', name: '机房 IPC', type: 'IPC-HD', status: 'online', ip: '192.168.10.14', location: '核心机房', previewColor: '#4527a0' },
  { id: 'cam-05', name: '访客区 IPC', type: 'IPC-STD', status: 'online', ip: '192.168.10.15', location: '访客接待', previewColor: '#0277bd' },
  { id: 'cam-06', name: '解码输出', type: 'DECODER', status: 'online', ip: '192.168.10.20', location: '电视墙主机', previewColor: '#37474f' },
];

export type WallLayoutMode = 'grid-12' | 'split-1' | 'split-2' | 'split-6';

export const WALL_ROWS = 3;
export const WALL_COLS = 4;

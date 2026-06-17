/** 平台元信息（mock） */
export const PLATFORM_META = {
  title: '安防虚拟仿真与虚实结合组网演示平台',
  subtitle: '招标现场演示平台 · 离线 Mock · adapter 预留真实接入',
  projectCode: 'BID-SEC-SIM-2026',
  bidDate: '2026-06-15',
  version: '1.0.0',
  mode: 'offline' as const,
};

/** 演示准备状态枚举 */
export type DemoReadyStatus = 'idle' | 'checking' | 'ready' | 'warning';

export const DEMO_STATUS_LABEL: Record<DemoReadyStatus, string> = {
  idle: '未检测',
  checking: '检测中',
  ready: '演示就绪',
  warning: '需确认',
};

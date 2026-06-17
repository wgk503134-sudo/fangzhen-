export type TwinAlarmType = 'motion' | 'intrusion' | 'offline' | 'manual';

export const ALARM_TYPE_LABEL: Record<TwinAlarmType, string> = {
  motion: '移动侦测',
  intrusion: '入侵报警',
  offline: '设备离线',
  manual: '手动触发',
};

export interface TwinAlarmTemplate {
  type: TwinAlarmType;
  defaultMessage: string;
}

export const DEFAULT_ALARM_TEMPLATES: TwinAlarmTemplate[] = [
  { type: 'motion', defaultMessage: '检测到移动目标' },
  { type: 'intrusion', defaultMessage: '周界入侵告警' },
  { type: 'offline', defaultMessage: '设备通信中断' },
  { type: 'manual', defaultMessage: '人工测试报警' },
];

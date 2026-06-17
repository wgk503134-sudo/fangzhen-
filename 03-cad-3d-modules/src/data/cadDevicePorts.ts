/** CAD 工程图设备类型 — 端子/接口定义（与 3D 模型清单语义对齐） */

export interface CadPortDefinition {
  id: string;
  label: string;
  portType: string;
}

export const CAD_DEVICE_TYPE_LABELS: Record<string, string> = {
  IPC: 'IPC 摄像机',
  NVR: 'NVR 录像机',
  ACCESS: '门禁控制器',
  READER: '门禁读卡器',
  INTERCOM: '访客对讲',
  ALARM: '报警主机',
  IR: '红外探测器',
  SIREN: '声光报警器',
  BARRIER: '停车场道闸',
  LPR: '车牌识别相机',
  SWITCH: 'PoE 交换机',
  LIGHT: '补光灯',
  POWER: '弱电箱/电源',
  CABLE_TRAY: '线槽/桥架',
  ELOCK: '电锁',
  EXIT: '出门按钮',
  IO_MOD: 'I/O 模块',
};

/** 按设备类型聚合的端子定义 */
export const CAD_DEVICE_PORTS: Record<string, CadPortDefinition[]> = {
  IPC: [
    { id: 'eth0', label: 'RJ45 网口', portType: 'eth' },
    { id: 'dc12v', label: 'DC 12V 电源', portType: 'power' },
    { id: 'bnc', label: 'BNC 同轴', portType: 'coax' },
    { id: 'alarmIn', label: '报警输入', portType: 'alarm' },
  ],
  NVR: [
    { id: 'eth0', label: 'RJ45 网口', portType: 'eth' },
    { id: 'power', label: '电源输入', portType: 'power' },
    { id: 'bncIn', label: 'BNC 视频输入', portType: 'coax' },
  ],
  ACCESS: [
    { id: 'eth0', label: 'RJ45 网口', portType: 'eth' },
    { id: 'power', label: '电源输入', portType: 'power' },
    { id: 'rs485', label: 'RS485', portType: 'control' },
    { id: 'wiegand', label: '韦根读卡器', portType: 'control' },
    { id: 'relay', label: '电锁继电器', portType: 'control' },
  ],
  READER: [
    { id: 'wiegand', label: '韦根接口', portType: 'control' },
    { id: 'power', label: '电源输入', portType: 'power' },
  ],
  INTERCOM: [
    { id: 'eth0', label: 'RJ45 网口', portType: 'eth' },
    { id: 'power', label: '电源输入', portType: 'power' },
    { id: 'call', label: '呼叫按钮', portType: 'control' },
  ],
  ALARM: [
    { id: 'eth0', label: 'RJ45 网口', portType: 'eth' },
    { id: 'power', label: '电源输入', portType: 'power' },
    { id: 'zone', label: '防区端子', portType: 'control' },
    { id: 'alarmOut', label: '报警输出', portType: 'alarm' },
  ],
  IR: [
    { id: 'alarmOut', label: '报警输出', portType: 'alarm' },
    { id: 'power', label: '电源输入', portType: 'power' },
  ],
  SIREN: [
    { id: 'power', label: '电源输入', portType: 'power' },
    { id: 'control', label: '控制输入', portType: 'control' },
  ],
  BARRIER: [
    { id: 'control', label: '道闸控制', portType: 'control' },
    { id: 'power', label: '电源输入', portType: 'power' },
  ],
  LPR: [
    { id: 'eth0', label: 'RJ45 网口', portType: 'eth' },
    { id: 'power', label: 'DC 12V 电源', portType: 'power' },
  ],
  SWITCH: [
    { id: 'lan1', label: 'LAN 口', portType: 'lan' },
    { id: 'power', label: '电源输入', portType: 'power' },
  ],
  LIGHT: [
    { id: 'power', label: '电源输入', portType: 'power' },
    { id: 'control', label: '控制信号', portType: 'control' },
  ],
  POWER: [
    { id: 'powerIn', label: '电源输入', portType: 'power_in' },
    { id: 'powerOut', label: '电源输出', portType: 'power_out' },
  ],
  CABLE_TRAY: [
    { id: 'route', label: '走线面', portType: 'control' },
  ],
  ELOCK: [
    { id: 'control', label: '控制端', portType: 'control' },
    { id: 'power', label: '电源端', portType: 'power' },
  ],
  EXIT: [
    { id: 'di', label: 'DI 输入', portType: 'control' },
    { id: 'com', label: '公共端', portType: 'control' },
  ],
  IO_MOD: [
    { id: 'di1', label: 'DI 输入', portType: 'control' },
    { id: 'do1', label: 'DO 输出', portType: 'control' },
  ],
};

export function getCadDeviceTypeOptions() {
  return Object.keys(CAD_DEVICE_PORTS).map((value) => ({
    value,
    label: CAD_DEVICE_TYPE_LABELS[value] ?? value,
  }));
}

export function getCadConnectableDeviceTypeOptions() {
  return getCadDeviceTypeOptions().filter(
    (d) => getCadPortTypesForDeviceType(d.value).length > 0,
  );
}

export function getCadPortTypesForDeviceType(deviceType: string): string[] {
  const ports = CAD_DEVICE_PORTS[deviceType] ?? [];
  return [...new Set(ports.map((p) => p.portType))].sort();
}

export interface CadPortTypeOption {
  value: string;
  label: string;
}

export function getCadPortTypeOptionsForDeviceType(deviceType: string): CadPortTypeOption[] {
  const seen = new Set<string>();
  const options: CadPortTypeOption[] = [];
  for (const p of CAD_DEVICE_PORTS[deviceType] ?? []) {
    if (seen.has(p.portType)) continue;
    seen.add(p.portType);
    options.push({ value: p.portType, label: `${p.label} (${p.portType})` });
  }
  return options.sort((a, b) => a.value.localeCompare(b.value));
}

export function validateCadTerminalRulePorts(input: {
  fromDeviceType: string;
  fromPortType: string;
  toDeviceType: string;
  toPortType: string;
}): { valid: boolean; message: string } {
  const fromPorts = getCadPortTypesForDeviceType(input.fromDeviceType);
  const toPorts = getCadPortTypesForDeviceType(input.toDeviceType);

  if (fromPorts.length === 0) {
    return { valid: false, message: `设备类型 ${input.fromDeviceType} 无可接线端子` };
  }
  if (toPorts.length === 0) {
    return { valid: false, message: `设备类型 ${input.toDeviceType} 无可接线端子` };
  }
  if (!fromPorts.includes(input.fromPortType)) {
    return {
      valid: false,
      message: `${CAD_DEVICE_TYPE_LABELS[input.fromDeviceType] ?? input.fromDeviceType} 不存在 ${input.fromPortType} 端子`,
    };
  }
  if (!toPorts.includes(input.toPortType)) {
    return {
      valid: false,
      message: `${CAD_DEVICE_TYPE_LABELS[input.toDeviceType] ?? input.toDeviceType} 不存在 ${input.toPortType} 端子`,
    };
  }
  return { valid: true, message: '端子类型校验通过' };
}

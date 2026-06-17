/** 3D 模型资产清单 — GLB 路径 + 程序化 fallback + 接口定义 */

export type ModelCategory = 'security' | 'rack' | 'auxiliary' | 'custom';

export type ProceduralFallbackType =
  | 'procedural-camera-fixed'
  | 'procedural-camera-ptz'
  | 'procedural-access-controller'
  | 'procedural-visitor-intercom'
  | 'procedural-security-bench'
  | 'procedural-cable-tray'
  | 'procedural-weak-current-box'
  | 'procedural-network-switch'
  | 'procedural-decoder';

export interface ModelPortDefinition {
  id: string;
  label: string;
  /** 接口类型：eth / power / rs485 / alarm / relay / audio / unlock / lan */
  portType: string;
  /** 本地坐标（相对设备原点） */
  position: { x: number; y: number; z: number };
  /** 是否为关键接口（未选中时也显示） */
  primary?: boolean;
}

export interface ThreeModelManifestEntry {
  id: string;
  /** 兼容旧 templateId */
  legacyTemplateId?: string;
  name: string;
  category: ModelCategory;
  deviceType: string;
  assetUrl: string;
  fallbackType: ProceduralFallbackType;
  defaultScale: { x: number; y: number; z: number };
  thumbnail: string;
  description: string;
  color: string;
  ports: ModelPortDefinition[];
}

export const THREE_MODEL_MANIFEST: ThreeModelManifestEntry[] = [
  {
    id: 'camera-fixed',
    legacyTemplateId: 'mdl-ipc',
    name: '网络摄像机',
    category: 'security',
    deviceType: 'IPC',
    assetUrl: '/models/security/camera-fixed.glb',
    fallbackType: 'procedural-camera-fixed',
    defaultScale: { x: 1, y: 1, z: 1 },
    thumbnail: '📷',
    description: '枪型网络摄像机，含镜头、支架与尾部网口/电源/报警端子',
    color: '#eceff1',
    ports: [
      { id: 'eth0', label: 'RJ45 网口', portType: 'eth', position: { x: 0, y: 0.15, z: -0.35 }, primary: true },
      { id: 'dc12v', label: 'DC 12V 电源', portType: 'power', position: { x: -0.12, y: 0.15, z: -0.35 }, primary: true },
      { id: 'alarmIn', label: '报警输入', portType: 'alarm', position: { x: 0.12, y: 0.15, z: -0.35 } },
      { id: 'alarmOut', label: '报警输出', portType: 'alarm', position: { x: 0.2, y: 0.15, z: -0.35 } },
    ],
  },
  {
    id: 'camera-ptz',
    name: '云台摄像机',
    category: 'security',
    deviceType: 'PTZ',
    assetUrl: '/models/security/camera-ptz.glb',
    fallbackType: 'procedural-camera-ptz',
    defaultScale: { x: 1, y: 1, z: 1 },
    thumbnail: '🎥',
    description: '高速球/云台摄像机，半球罩 + 旋转云台底座',
    color: '#cfd8dc',
    ports: [
      { id: 'eth0', label: 'RJ45 网口', portType: 'eth', position: { x: 0, y: -0.25, z: 0 }, primary: true },
      { id: 'dc12v', label: 'DC 12V 电源', portType: 'power', position: { x: -0.15, y: -0.25, z: 0 }, primary: true },
      { id: 'alarmIn', label: '报警输入', portType: 'alarm', position: { x: 0.15, y: -0.25, z: 0 } },
    ],
  },
  {
    id: 'access-controller',
    legacyTemplateId: 'mdl-access',
    name: '门禁主机',
    category: 'security',
    deviceType: 'ACCESS',
    assetUrl: '/models/security/access-controller.glb',
    fallbackType: 'procedural-access-controller',
    defaultScale: { x: 1, y: 1.2, z: 0.6 },
    thumbnail: '🚪',
    description: '立式门禁控制主机，含屏幕、按键与接线端子排',
    color: '#37474f',
    ports: [
      { id: 'eth0', label: 'RJ45 网口', portType: 'eth', position: { x: 0.35, y: 0.5, z: 0.08 }, primary: true },
      { id: 'power', label: '电源输入', portType: 'power', position: { x: -0.35, y: 0.5, z: 0.08 }, primary: true },
      { id: 'lockRelay', label: '电锁继电器', portType: 'relay', position: { x: -0.35, y: 0.35, z: 0.08 } },
      { id: 'wiegand', label: '韦根读卡器', portType: 'wiegand', position: { x: 0.35, y: 0.35, z: 0.08 } },
      { id: 'rs485', label: 'RS485', portType: 'rs485', position: { x: 0, y: 0.2, z: 0.08 }, primary: true },
      { id: 'exitButton', label: '出门按钮', portType: 'control', position: { x: -0.2, y: 0.2, z: 0.08 } },
      { id: 'doorSensor', label: '门磁', portType: 'alarm', position: { x: 0.2, y: 0.2, z: 0.08 } },
    ],
  },
  {
    id: 'visitor-intercom',
    legacyTemplateId: 'mdl-intercom',
    name: '访客对讲',
    category: 'security',
    deviceType: 'INTERCOM',
    assetUrl: '/models/security/visitor-intercom.glb',
    fallbackType: 'procedural-visitor-intercom',
    defaultScale: { x: 0.8, y: 1, z: 0.4 },
    thumbnail: '📞',
    description: '访客可视对讲面板，含摄像头孔、喇叭网孔与呼叫键',
    color: '#455a64',
    ports: [
      { id: 'eth0', label: 'RJ45 网口', portType: 'eth', position: { x: 0, y: -0.45, z: 0.06 }, primary: true },
      { id: 'power', label: '电源', portType: 'power', position: { x: -0.15, y: -0.45, z: 0.06 }, primary: true },
      { id: 'audio', label: '音频', portType: 'audio', position: { x: 0.15, y: -0.45, z: 0.06 } },
      { id: 'unlock', label: '开锁控制', portType: 'unlock', position: { x: 0, y: -0.55, z: 0.06 } },
      { id: 'alarm', label: '报警输入', portType: 'alarm', position: { x: 0.25, y: -0.45, z: 0.06 } },
    ],
  },
  {
    id: 'security-bench',
    legacyTemplateId: 'mdl-rack',
    name: '标准台架',
    category: 'rack',
    deviceType: 'RACK',
    assetUrl: '/models/security/security-bench.glb',
    fallbackType: 'procedural-security-bench',
    defaultScale: { x: 2, y: 2.5, z: 1 },
    thumbnail: '🗄️',
    description: '实训标准台架：桌面 + 金属支架 + 安装背板 + 走线槽',
    color: '#78909c',
    ports: [],
  },
  {
    id: 'cable-tray',
    legacyTemplateId: 'mdl-tray',
    name: '线槽',
    category: 'auxiliary',
    deviceType: 'CABLE_TRAY',
    assetUrl: '/models/security/cable-tray.glb',
    fallbackType: 'procedural-cable-tray',
    defaultScale: { x: 3, y: 0.2, z: 0.6 },
    thumbnail: '📐',
    description: '弱电线槽，支持连线吸附归置',
    color: '#8d6e63',
    ports: [],
  },
  {
    id: 'weak-current-box',
    legacyTemplateId: 'mdl-power',
    name: '辅助电源箱',
    category: 'auxiliary',
    deviceType: 'POWER',
    assetUrl: '/models/security/weak-current-box.glb',
    fallbackType: 'procedural-weak-current-box',
    defaultScale: { x: 0.6, y: 0.8, z: 0.4 },
    thumbnail: '🔋',
    description: '辅助电源箱，含指示灯与输入/输出端子',
    color: '#ab47bc',
    ports: [
      { id: 'powerIn', label: '电源输入', portType: 'power_in', position: { x: -0.2, y: 0, z: 0.22 }, primary: true },
      { id: 'powerOut', label: '电源输出', portType: 'power_out', position: { x: 0.2, y: 0, z: 0.22 }, primary: true },
    ],
  },
  {
    id: 'network-switch',
    name: '交换机',
    category: 'auxiliary',
    deviceType: 'SWITCH',
    assetUrl: '/models/security/network-switch.glb',
    fallbackType: 'procedural-network-switch',
    defaultScale: { x: 1.2, y: 0.25, z: 0.8 },
    thumbnail: '🔌',
    description: '8 口弱电交换机，前面板 RJ45 与电源口',
    color: '#263238',
    ports: [
      { id: 'lan1', label: 'LAN1', portType: 'lan', position: { x: -0.42, y: 0.05, z: 0.2 }, primary: true },
      { id: 'lan2', label: 'LAN2', portType: 'lan', position: { x: -0.3, y: 0.05, z: 0.2 } },
      { id: 'lan3', label: 'LAN3', portType: 'lan', position: { x: -0.18, y: 0.05, z: 0.2 } },
      { id: 'lan4', label: 'LAN4', portType: 'lan', position: { x: -0.06, y: 0.05, z: 0.2 } },
      { id: 'lan5', label: 'LAN5', portType: 'lan', position: { x: 0.06, y: 0.05, z: 0.2 } },
      { id: 'lan6', label: 'LAN6', portType: 'lan', position: { x: 0.18, y: 0.05, z: 0.2 } },
      { id: 'lan7', label: 'LAN7', portType: 'lan', position: { x: 0.3, y: 0.05, z: 0.2 } },
      { id: 'lan8', label: 'LAN8', portType: 'lan', position: { x: 0.42, y: 0.05, z: 0.2 } },
      { id: 'power', label: '电源输入', portType: 'power', position: { x: 0.5, y: 0.05, z: -0.15 }, primary: true },
    ],
  },
  {
    id: 'decoder',
    name: '解码器',
    category: 'auxiliary',
    deviceType: 'DECODER',
    assetUrl: '/models/security/decoder.glb',
    fallbackType: 'procedural-decoder',
    defaultScale: { x: 1, y: 0.35, z: 0.7 },
    thumbnail: '📺',
    description: '视频解码上墙设备',
    color: '#37474f',
    ports: [
      { id: 'eth0', label: 'RJ45 网口', portType: 'eth', position: { x: 0, y: 0, z: 0.25 }, primary: true },
      { id: 'hdmi', label: 'HDMI 输出', portType: 'video', position: { x: -0.25, y: 0, z: 0.25 } },
      { id: 'power', label: '电源输入', portType: 'power', position: { x: 0.25, y: 0, z: 0.25 }, primary: true },
    ],
  },
];

export const MODEL_LIBRARY_GROUPS = [
  {
    title: '安防设备',
    ids: ['camera-fixed', 'camera-ptz', 'access-controller', 'visitor-intercom'],
  },
  {
    title: '台架设施',
    ids: ['security-bench', 'cable-tray'],
  },
  {
    title: '辅助设备',
    ids: ['weak-current-box', 'network-switch', 'decoder'],
  },
];

export function findManifest(idOrLegacy: string) {
  return THREE_MODEL_MANIFEST.find(
    (m) => m.id === idOrLegacy || m.legacyTemplateId === idOrLegacy,
  );
}

export function clonePorts(manifestId: string): ModelPortDefinition[] {
  const m = findManifest(manifestId);
  if (!m) return [];
  return m.ports.map((p) => ({ ...p, position: { ...p.position } }));
}

export const DEVICE_TYPE_LABELS: Record<string, string> = {
  IPC: '网络摄像机',
  PTZ: '云台摄像机',
  ACCESS: '门禁主机',
  INTERCOM: '访客对讲',
  RACK: '安防台架',
  CABLE_TRAY: '线槽',
  POWER: '弱电箱/电源',
  SWITCH: '交换机',
  DECODER: '解码器',
};

export function getDeviceTypeOptions() {
  const types = new Set<string>();
  for (const m of THREE_MODEL_MANIFEST) {
    types.add(m.deviceType);
  }
  return [...types].map((value) => ({
    value,
    label: DEVICE_TYPE_LABELS[value] ?? value,
  }));
}

export function getPortTypeOptions() {
  const types = new Set<string>();
  for (const m of THREE_MODEL_MANIFEST) {
    for (const p of m.ports) types.add(p.portType);
  }
  return [...types].sort().map((value) => ({ value, label: value }));
}

/** 某设备类型在模型清单中实际具备的接口类型（去重） */
export function getPortTypesForDeviceType(deviceType: string): string[] {
  const types = new Set<string>();
  for (const m of THREE_MODEL_MANIFEST) {
    if (m.deviceType !== deviceType) continue;
    for (const p of m.ports) types.add(p.portType);
  }
  return [...types].sort();
}

export interface DevicePortTypeOption {
  value: string;
  label: string;
}

/** 按设备类型列出可选接口（每种 portType 保留对应端子名称） */
export function getPortTypeOptionsForDeviceType(deviceType: string): DevicePortTypeOption[] {
  const options: DevicePortTypeOption[] = [];
  const seen = new Set<string>();
  for (const m of THREE_MODEL_MANIFEST) {
    if (m.deviceType !== deviceType) continue;
    for (const p of m.ports) {
      if (seen.has(p.portType)) continue;
      seen.add(p.portType);
      options.push({
        value: p.portType,
        label: `${p.label} (${p.portType})`,
      });
    }
  }
  return options.sort((a, b) => a.value.localeCompare(b.value));
}

export function deviceTypeHasPortType(deviceType: string, portType: string): boolean {
  return getPortTypesForDeviceType(deviceType).includes(portType);
}

/** 仅含至少一个接口的设备类型，用于端子规则配置 */
export function getConnectableDeviceTypeOptions() {
  return getDeviceTypeOptions().filter(
    (d) => getPortTypesForDeviceType(d.value).length > 0,
  );
}

export function validateTerminalRulePorts(input: {
  fromDeviceType: string;
  fromPortType: string;
  toDeviceType: string;
  toPortType: string;
}): { valid: boolean; message: string } {
  const fromPorts = getPortTypesForDeviceType(input.fromDeviceType);
  const toPorts = getPortTypesForDeviceType(input.toDeviceType);

  if (fromPorts.length === 0) {
    return { valid: false, message: `设备类型 ${input.fromDeviceType} 无可接线接口` };
  }
  if (toPorts.length === 0) {
    return { valid: false, message: `设备类型 ${input.toDeviceType} 无可接线接口` };
  }
  if (!fromPorts.includes(input.fromPortType)) {
    return {
      valid: false,
      message: `${DEVICE_TYPE_LABELS[input.fromDeviceType] ?? input.fromDeviceType} 不存在 ${input.fromPortType} 接口`,
    };
  }
  if (!toPorts.includes(input.toPortType)) {
    return {
      valid: false,
      message: `${DEVICE_TYPE_LABELS[input.toDeviceType] ?? input.toDeviceType} 不存在 ${input.toPortType} 接口`,
    };
  }
  return { valid: true, message: '接口类型校验通过' };
}

export function getDeviceTypeForManifest(manifestId: string): string {
  return findManifest(manifestId)?.deviceType ?? 'UNKNOWN';
}

import type { ConnectionType } from './cadDevices';
import { CAD_DEVICE_TYPE_LABELS, getCadPortTypesForDeviceType } from './cadDevicePorts';
import { CONNECTION_TYPE_LABEL } from './cadDevices';

export interface ConnectionRule {
  id: string;
  fromType: string;
  toType: string;
  allowedTypes: ConnectionType[];
  description: string;
}

/** 线缆/连线类型与端子类型映射 */
export const CAD_CONNECTION_ALLOWED_PORTS: Record<ConnectionType, string[]> = {
  network: ['eth', 'lan'],
  power: ['power', 'power_in', 'power_out'],
  coax: ['coax'],
  control: ['control', 'alarm'],
};

export const CAD_CONNECTION_TYPES: Array<{ value: ConnectionType; label: string }> = (
  Object.keys(CONNECTION_TYPE_LABEL) as ConnectionType[]
).map((value) => ({ value, label: CONNECTION_TYPE_LABEL[value] }));

export interface CadTerminalRule {
  id: string;
  fromType: string;
  toType: string;
  allowed: boolean;
  note: string;
  fromDeviceType?: string;
  toDeviceType?: string;
  fromPortType?: string;
  toPortType?: string;
  cableType?: string;
  connectionType?: ConnectionType;
}

export interface CadCableTrayRule {
  id: string;
  name: string;
  routing: string;
  capacity: number;
  enabled: boolean;
  fromDeviceType?: string;
  toDeviceType?: string;
  cableType?: string;
  connectionType?: ConnectionType;
}

export const DEFAULT_CAD_TERMINAL_RULES: CadTerminalRule[] = [
  {
    id: 'term-ipc-nvr',
    fromType: 'IPC',
    toType: 'NVR',
    allowed: true,
    note: 'IPC 与 NVR 之间允许网线/同轴',
  },
  {
    id: 'term-ipc-switch',
    fromType: 'IPC',
    toType: 'SWITCH',
    allowed: true,
    note: 'IPC 与交换机之间允许网线',
  },
  {
    id: 'term-access-alarm',
    fromType: 'ACCESS',
    toType: 'ALARM',
    allowed: true,
    note: '门禁与报警主机控制信号',
  },
];

export const DEFAULT_CAD_CABLE_TRAY_RULES: CadCableTrayRule[] = [
  {
    id: 'tray-main',
    name: '主线槽归置',
    routing: '沿图框顶部弱电桥架走线',
    capacity: 12,
    enabled: true,
  },
  {
    id: 'tray-branch',
    name: '分支线槽',
    routing: '垂直引至设备端子排',
    capacity: 6,
    enabled: true,
  },
];

export const CAD_CONNECTION_RULES: ConnectionRule[] = [
  {
    id: 'r1',
    fromType: 'IPC',
    toType: 'NVR',
    allowedTypes: ['network', 'coax'],
    description: 'IPC 与 NVR 之间仅允许网线或同轴视频线',
  },
  {
    id: 'r2',
    fromType: 'IPC',
    toType: 'SWITCH',
    allowedTypes: ['network'],
    description: 'IPC 与交换机之间仅允许网线',
  },
  {
    id: 'r3',
    fromType: 'NVR',
    toType: 'SWITCH',
    allowedTypes: ['network'],
    description: 'NVR 与交换机之间仅允许网线',
  },
  {
    id: 'r4',
    fromType: 'ACCESS',
    toType: 'ALARM',
    allowedTypes: ['control'],
    description: '门禁与报警主机之间仅允许控制信号线',
  },
  {
    id: 'r5',
    fromType: 'LIGHT',
    toType: 'IPC',
    allowedTypes: ['power'],
    description: '补光灯与 IPC 之间仅允许电源线',
  },
];

export const FORBIDDEN_PAIRS: Array<[string, string]> = [
  ['IPC', 'ALARM'],
  ['IPC', 'ACCESS'],
  ['LIGHT', 'NVR'],
  ['ALARM', 'SWITCH'],
];

export interface ConnectionValidation {
  valid: boolean;
  message: string;
  suggestedType?: ConnectionType;
}

export function formatCadTerminalRuleNote(input: {
  fromDeviceType: string;
  fromPortType: string;
  toDeviceType: string;
  toPortType: string;
  connectionType: ConnectionType;
}): string {
  const fromDev = CAD_DEVICE_TYPE_LABELS[input.fromDeviceType] ?? input.fromDeviceType;
  const toDev = CAD_DEVICE_TYPE_LABELS[input.toDeviceType] ?? input.toDeviceType;
  const cable = CONNECTION_TYPE_LABEL[input.connectionType];
  return `${fromDev}[${input.fromPortType}] --${cable}--> ${toDev}[${input.toPortType}]`;
}

export function isDetailedCadTerminalRule(rule: CadTerminalRule): boolean {
  return !!(rule.fromPortType && rule.toPortType && (rule.cableType ?? rule.connectionType));
}

function ruleDeviceType(rule: CadTerminalRule, side: 'from' | 'to'): string {
  if (side === 'from') return rule.fromDeviceType ?? rule.fromType;
  return rule.toDeviceType ?? rule.toType;
}

function connectionMatchesCadTerminalRule(
  rule: CadTerminalRule,
  fromDeviceType: string,
  toDeviceType: string,
  fromPortType: string,
  toPortType: string,
  connectionType: ConnectionType,
): boolean {
  if (!isDetailedCadTerminalRule(rule)) return false;

  const portMatch = (rulePort: string, actualPort: string) => {
    if (rulePort === actualPort) return true;
    if (connectionType === 'network') {
      const net = new Set(['eth', 'lan']);
      return net.has(rulePort) && net.has(actualPort);
    }
    return false;
  };

  const cable = rule.cableType ?? rule.connectionType;
  const forward =
    ruleDeviceType(rule, 'from') === fromDeviceType &&
    ruleDeviceType(rule, 'to') === toDeviceType &&
    portMatch(rule.fromPortType!, fromPortType) &&
    portMatch(rule.toPortType!, toPortType) &&
    cable === connectionType;

  const reverse =
    ruleDeviceType(rule, 'from') === toDeviceType &&
    ruleDeviceType(rule, 'to') === fromDeviceType &&
    portMatch(rule.fromPortType!, toPortType) &&
    portMatch(rule.toPortType!, fromPortType) &&
    cable === connectionType;

  return forward || reverse;
}

function legacyCadDevicePairBlocked(
  fromDeviceType: string,
  toDeviceType: string,
): ConnectionValidation | null {
  for (const [a, b] of FORBIDDEN_PAIRS) {
    if (
      (fromDeviceType === a && toDeviceType === b) ||
      (fromDeviceType === b && toDeviceType === a)
    ) {
      return {
        valid: false,
        message: `违规：${fromDeviceType} 与 ${toDeviceType} 不允许直连`,
      };
    }
  }
  return null;
}

function cadDevicePairMatches(
  rule: CadTerminalRule,
  fromDeviceType: string,
  toDeviceType: string,
): boolean {
  return (
    (ruleDeviceType(rule, 'from') === fromDeviceType &&
      ruleDeviceType(rule, 'to') === toDeviceType) ||
    (ruleDeviceType(rule, 'from') === toDeviceType &&
      ruleDeviceType(rule, 'to') === fromDeviceType)
  );
}

function findLegacyCadAllowedRule(
  rules: CadTerminalRule[],
  fromDeviceType: string,
  toDeviceType: string,
): CadTerminalRule | undefined {
  return rules
    .filter((r) => !isDetailedCadTerminalRule(r) && r.allowed)
    .find((r) => cadDevicePairMatches(r, fromDeviceType, toDeviceType));
}

function findLegacyCadForbiddenRule(
  rules: CadTerminalRule[],
  fromDeviceType: string,
  toDeviceType: string,
): CadTerminalRule | undefined {
  return rules
    .filter((r) => !isDetailedCadTerminalRule(r) && !r.allowed)
    .find((r) => cadDevicePairMatches(r, fromDeviceType, toDeviceType));
}

function isDetailedCadCableTrayRule(rule: CadCableTrayRule): boolean {
  return !!(rule.fromDeviceType && rule.toDeviceType && rule.connectionType);
}

function trayRuleMatches(
  rule: CadCableTrayRule,
  fromDeviceType: string,
  toDeviceType: string,
  connectionType: ConnectionType,
): boolean {
  if (!isDetailedCadCableTrayRule(rule)) return false;
  const forward =
    rule.fromDeviceType === fromDeviceType &&
    rule.toDeviceType === toDeviceType &&
    rule.connectionType === connectionType;
  const reverse =
    rule.fromDeviceType === toDeviceType &&
    rule.toDeviceType === fromDeviceType &&
    rule.connectionType === connectionType;
  return forward || reverse;
}

export function validateCableTrayPath(
  fromDeviceType: string,
  toDeviceType: string,
  connectionType: ConnectionType,
  pathMode: 'direct' | 'tray',
  cableTrayRules: CadCableTrayRule[],
): ConnectionValidation {
  if (pathMode !== 'tray') {
    return { valid: true, message: '直连走线' };
  }

  const enabled = cableTrayRules.filter((r) => r.enabled);
  if (enabled.length === 0) {
    return { valid: false, message: '未配置可用的线槽规则' };
  }

  const detailed = enabled.filter(isDetailedCadCableTrayRule);
  if (detailed.length > 0) {
    const matched = detailed.find((r) =>
      trayRuleMatches(r, fromDeviceType, toDeviceType, connectionType),
    );
    if (!matched) {
      return {
        valid: false,
        message: '未找到匹配的线槽归置规则，请先配置线槽规则',
      };
    }
    return {
      valid: true,
      message: `线槽归置：${matched.name}（${matched.routing}）`,
    };
  }

  const generic = enabled[0];
  return {
    valid: true,
    message: `线槽归置：${generic.name}（${generic.routing}）`,
  };
}

export function validateConnectionWithRules(
  fromDeviceType: string,
  toDeviceType: string,
  connectionType: ConnectionType,
  fromPortType: string,
  toPortType: string,
  terminalRules: CadTerminalRule[],
  cableTrayRules: CadCableTrayRule[],
  pathMode: 'direct' | 'tray' = 'direct',
): ConnectionValidation {
  const forbidden = legacyCadDevicePairBlocked(fromDeviceType, toDeviceType);
  if (forbidden) return forbidden;

  if (terminalRules.length === 0) {
    return {
      valid: false,
      message: '尚未配置端子规则，请先在「端子规则」中添加并确定后再连线',
    };
  }

  const detailedRules = terminalRules.filter(isDetailedCadTerminalRule);
  const detailedMatch = detailedRules.find((r) =>
    connectionMatchesCadTerminalRule(
      r,
      fromDeviceType,
      toDeviceType,
      fromPortType,
      toPortType,
      connectionType,
    ),
  );

  if (detailedMatch) {
    if (!detailedMatch.allowed) {
      return { valid: false, message: `端子规则禁止：${detailedMatch.note}` };
    }
  } else if (detailedRules.length > 0) {
    const samePair = detailedRules.filter((r) =>
      cadDevicePairMatches(r, fromDeviceType, toDeviceType),
    );
    if (samePair.length > 0) {
      const cables = [
        ...new Set(samePair.map((r) => CONNECTION_TYPE_LABEL[r.connectionType!] ?? r.connectionType)),
      ];
      return {
        valid: false,
        message: `该设备对已配置 ${cables.join('、')} 规则，请调整端子或连线类型后重试`,
      };
    }
    return {
      valid: false,
      message: '未找到匹配的端子规则，请确认设备、端子类型与线缆与规则一致',
    };
  } else {
    const legacyForbidden = findLegacyCadForbiddenRule(
      terminalRules,
      fromDeviceType,
      toDeviceType,
    );
    if (legacyForbidden) {
      return { valid: false, message: `端子规则禁止：${legacyForbidden.note}` };
    }
    const legacyAllowed = findLegacyCadAllowedRule(
      terminalRules,
      fromDeviceType,
      toDeviceType,
    );
    if (!legacyAllowed) {
      return {
        valid: false,
        message: '未找到匹配的端子规则，请先在「端子规则」中配置并确定',
      };
    }
  }

  const tray = validateCableTrayPath(
    fromDeviceType,
    toDeviceType,
    connectionType,
    pathMode,
    cableTrayRules,
  );
  if (!tray.valid) return tray;

  return {
    valid: true,
    message: `合规：${fromDeviceType}[${fromPortType}] → ${toDeviceType}[${toPortType}]（${CONNECTION_TYPE_LABEL[connectionType]}）；${tray.message}`,
    suggestedType: connectionType,
  };
}

export function resolvePortsForConnection(
  fromDeviceType: string,
  toDeviceType: string,
  connectionType: ConnectionType,
): { fromPortType: string; toPortType: string } | null {
  const allowed = CAD_CONNECTION_ALLOWED_PORTS[connectionType];
  const fromPorts = getCadPortTypesForDeviceType(fromDeviceType);
  const toPorts = getCadPortTypesForDeviceType(toDeviceType);
  const fromPortType = allowed.find((p) => fromPorts.includes(p));
  const toPortType = allowed.find((p) => toPorts.includes(p));
  if (!fromPortType || !toPortType) return null;
  return { fromPortType, toPortType };
}

export function validateConnection(
  fromDeviceType: string,
  toDeviceType: string,
  connectionType: ConnectionType,
): ConnectionValidation {
  const ports = resolvePortsForConnection(fromDeviceType, toDeviceType, connectionType);
  if (!ports) {
    return {
      valid: false,
      message: `无法为 ${fromDeviceType} → ${toDeviceType} 匹配 ${CONNECTION_TYPE_LABEL[connectionType]} 端子`,
    };
  }
  return validateConnectionWithRules(
    fromDeviceType,
    toDeviceType,
    connectionType,
    ports.fromPortType,
    ports.toPortType,
    DEFAULT_CAD_TERMINAL_RULES,
    DEFAULT_CAD_CABLE_TRAY_RULES,
  );
}

export function suggestConnectionType(
  fromDeviceType: string,
  toDeviceType: string,
): ConnectionType | null {
  const rule = CAD_CONNECTION_RULES.find(
    (r) =>
      (r.fromType === fromDeviceType && r.toType === toDeviceType) ||
      (r.fromType === toDeviceType && r.toType === fromDeviceType),
  );
  return rule?.allowedTypes[0] ?? null;
}

export function getConnectionTypesForPorts(
  fromPortType: string,
  toPortType: string,
): ConnectionType[] {
  return (Object.keys(CAD_CONNECTION_ALLOWED_PORTS) as ConnectionType[]).filter((type) => {
    const allowed = CAD_CONNECTION_ALLOWED_PORTS[type];
    return allowed.includes(fromPortType) && allowed.includes(toPortType);
  });
}

export function isConnectionCompatibleWithPortTypes(
  connectionType: ConnectionType,
  fromPortType: string,
  toPortType: string,
): boolean {
  const allowed = CAD_CONNECTION_ALLOWED_PORTS[connectionType];
  if (!allowed) return false;
  const portOk = (port: string) => {
    if (allowed.includes(port)) return true;
    if (connectionType === 'network' && (port === 'eth' || port === 'lan')) return true;
    return false;
  };
  return portOk(fromPortType) && portOk(toPortType);
}

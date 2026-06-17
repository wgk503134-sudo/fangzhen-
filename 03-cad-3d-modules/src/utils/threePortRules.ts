import * as THREE from 'three';
import type { ModelPortDefinition } from '@/data/threeModelManifest';
import { DEVICE_TYPE_LABELS } from '@/data/threeModelManifest';

export interface CableTypeDef {
  value: string;
  label: string;
  allowedPortTypes: string[];
}

export const CABLE_TYPES: CableTypeDef[] = [
  { value: 'network', label: '网线', allowedPortTypes: ['eth', 'lan'] },
  { value: 'power', label: '电源线', allowedPortTypes: ['power', 'power_in', 'power_out'] },
  { value: 'rs485', label: 'RS485 总线', allowedPortTypes: ['rs485', 'wiegand'] },
  { value: 'alarm', label: '报警线', allowedPortTypes: ['alarm'] },
  { value: 'unlock', label: '开锁控制线', allowedPortTypes: ['unlock', 'relay', 'control'] },
  { value: 'control', label: '控制线', allowedPortTypes: ['control', 'relay', 'unlock'] },
];

export const PORT_TYPE_LABELS: Record<string, string> = {
  eth: '以太网口',
  lan: 'LAN',
  power: '电源',
  power_in: '电源输入',
  power_out: '电源输出',
  rs485: 'RS485',
  wiegand: '韦根',
  alarm: '报警',
  unlock: '开锁',
  relay: '继电器',
  control: '控制',
  video: '视频',
  audio: '音频',
};

export interface TerminalRuleLike {
  id: string;
  fromType: string;
  toType: string;
  fromDeviceType?: string;
  toDeviceType?: string;
  fromPortType?: string;
  toPortType?: string;
  cableType?: string;
  allowed: boolean;
  note: string;
}

export interface CableTrayRuleLike {
  id: string;
  name: string;
  routing: string;
  capacity: number;
  enabled: boolean;
  fromDeviceType?: string;
  toDeviceType?: string;
  cableType?: string;
}

export function getCableType(value: string) {
  return CABLE_TYPES.find((c) => c.value === value);
}

/** 线缆是否适配两端端子（规则配置提示用；接线时同样逻辑） */
export function isCableCompatibleWithPortTypes(
  cableType: string,
  fromPortType: string,
  toPortType: string,
): boolean {
  const cable = getCableType(cableType);
  if (!cable) return false;
  const portOk = (port: string) => {
    if (cable.allowedPortTypes.includes(port)) return true;
    if (cableType === 'network' && (port === 'eth' || port === 'lan')) return true;
    if (cableType === 'power' && ['power', 'power_in', 'power_out'].includes(port)) return true;
    return false;
  };
  return portOk(fromPortType) && portOk(toPortType);
}

export function getPortTypeLabel(portType: string) {
  return PORT_TYPE_LABELS[portType] ?? portType;
}

export function getDeviceTypeLabel(deviceType: string) {
  return DEVICE_TYPE_LABELS[deviceType] ?? deviceType;
}

export interface PortConnectionValidation {
  valid: boolean;
  message: string;
}

export function formatTerminalRuleNote(input: {
  fromDeviceType: string;
  fromPortType: string;
  toDeviceType: string;
  toPortType: string;
  cableType: string;
}): string {
  const cable = getCableType(input.cableType);
  const fromDev = getDeviceTypeLabel(input.fromDeviceType);
  const toDev = getDeviceTypeLabel(input.toDeviceType);
  const fromPort = getPortTypeLabel(input.fromPortType);
  const toPort = getPortTypeLabel(input.toPortType);
  return `${fromDev}[${fromPort}] --${cable?.label ?? input.cableType}--> ${toDev}[${toPort}]`;
}

export function isDetailedTerminalRule(rule: TerminalRuleLike): boolean {
  return !!(rule.fromPortType && rule.toPortType && rule.cableType);
}

export function hasDetailedTerminalRules(rules: TerminalRuleLike[]): boolean {
  return rules.some(isDetailedTerminalRule);
}

function ruleDeviceType(rule: TerminalRuleLike, side: 'from' | 'to'): string {
  if (side === 'from') return rule.fromDeviceType ?? rule.fromType;
  return rule.toDeviceType ?? rule.toType;
}

/** 网线场景下 IPC 的 eth 与交换机的 lan 视为同一类网络口 */
export function portTypesMatchForCable(
  rulePort: string,
  actualPort: string,
  cableType: string,
): boolean {
  if (rulePort === actualPort) return true;
  if (cableType === 'network') {
    const networkPorts = new Set(['eth', 'lan']);
    return networkPorts.has(rulePort) && networkPorts.has(actualPort);
  }
  if (cableType === 'power') {
    const powerPorts = new Set(['power', 'power_in', 'power_out']);
    return powerPorts.has(rulePort) && powerPorts.has(actualPort);
  }
  return false;
}

function devicePairMatches(
  rule: TerminalRuleLike,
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

export function isPortCompatibleWithCable(portType: string, cableType: string): boolean {
  return isCableCompatibleWithPortTypes(cableType, portType, portType);
}

export function filterPortsForCable<T extends { portType: string }>(
  ports: T[],
  cableType: string,
): T[] {
  return ports.filter((p) => isPortCompatibleWithCable(p.portType, cableType));
}

/** 按已生效规则（设备对 + 线缆）收集某一侧允许的端子类型 */
function portTypesFromRulesForSide(
  deviceType: string,
  peerDeviceType: string,
  side: 'from' | 'to',
  cableType: string,
  rules: TerminalRuleLike[],
): Set<string> {
  const types = new Set<string>();
  for (const rule of rules) {
    if (!isDetailedTerminalRule(rule) || !rule.allowed || rule.cableType !== cableType) continue;

    const forward =
      ruleDeviceType(rule, 'from') === deviceType &&
      ruleDeviceType(rule, 'to') === peerDeviceType;
    const reverse =
      ruleDeviceType(rule, 'from') === peerDeviceType &&
      ruleDeviceType(rule, 'to') === deviceType;

    if (forward) {
      types.add(side === 'from' ? rule.fromPortType! : rule.toPortType!);
    }
    if (reverse) {
      types.add(side === 'from' ? rule.toPortType! : rule.fromPortType!);
    }
  }
  return types;
}

/** 实操接线：优先展示规则允许的端子，无规则时按线缆物理兼容过滤 */
export function filterPortsForConnection<T extends { portType: string }>(
  ports: T[],
  deviceType: string,
  peerDeviceType: string | undefined,
  side: 'from' | 'to',
  cableType: string,
  rules: TerminalRuleLike[],
): T[] {
  if (!peerDeviceType) {
    return filterPortsForCable(ports, cableType);
  }
  const ruleTypes = portTypesFromRulesForSide(
    deviceType,
    peerDeviceType,
    side,
    cableType,
    rules,
  );
  if (ruleTypes.size === 0) {
    return filterPortsForCable(ports, cableType);
  }
  return ports.filter((p) =>
    [...ruleTypes].some((rt) => portTypesMatchForCable(rt, p.portType, cableType)),
  );
}

function formatRulePortSide(rule: TerminalRuleLike, side: 'from' | 'to'): string {
  const dev = getDeviceTypeLabel(ruleDeviceType(rule, side));
  const port = getPortTypeLabel((side === 'from' ? rule.fromPortType : rule.toPortType) ?? '');
  return `${dev}[${port}]`;
}

function connectionMatchesTerminalRule(
  rule: TerminalRuleLike,
  fromDeviceType: string,
  toDeviceType: string,
  fromPort: ModelPortDefinition,
  toPort: ModelPortDefinition,
  cableType: string,
): boolean {
  if (!isDetailedTerminalRule(rule)) return false;

  const forward =
    ruleDeviceType(rule, 'from') === fromDeviceType &&
    ruleDeviceType(rule, 'to') === toDeviceType &&
    portTypesMatchForCable(rule.fromPortType!, fromPort.portType, cableType) &&
    portTypesMatchForCable(rule.toPortType!, toPort.portType, cableType) &&
    rule.cableType === cableType;

  const reverse =
    ruleDeviceType(rule, 'from') === toDeviceType &&
    ruleDeviceType(rule, 'to') === fromDeviceType &&
    portTypesMatchForCable(rule.fromPortType!, toPort.portType, cableType) &&
    portTypesMatchForCable(rule.toPortType!, fromPort.portType, cableType) &&
    rule.cableType === cableType;

  return forward || reverse;
}

/** 按已生效规则为接线实操推荐端子（按 portType 匹配，与规则配置一致） */
export function suggestPortsFromTerminalRules(
  fromDeviceType: string,
  toDeviceType: string,
  fromPorts: ModelPortDefinition[],
  toPorts: ModelPortDefinition[],
  cableType: string,
  rules: TerminalRuleLike[],
): { fromPortId: string; toPortId: string } | null {
  for (const rule of rules) {
    if (!isDetailedTerminalRule(rule) || !rule.allowed || rule.cableType !== cableType) continue;

    if (
      ruleDeviceType(rule, 'from') === fromDeviceType &&
      ruleDeviceType(rule, 'to') === toDeviceType
    ) {
      const fp = fromPorts.find((p) =>
        portTypesMatchForCable(rule.fromPortType!, p.portType, cableType),
      );
      const tp = toPorts.find((p) =>
        portTypesMatchForCable(rule.toPortType!, p.portType, cableType),
      );
      if (fp && tp) return { fromPortId: fp.id, toPortId: tp.id };
    }

    if (
      ruleDeviceType(rule, 'from') === toDeviceType &&
      ruleDeviceType(rule, 'to') === fromDeviceType
    ) {
      const fp = fromPorts.find((p) =>
        portTypesMatchForCable(rule.toPortType!, p.portType, cableType),
      );
      const tp = toPorts.find((p) =>
        portTypesMatchForCable(rule.fromPortType!, p.portType, cableType),
      );
      if (fp && tp) return { fromPortId: fp.id, toPortId: tp.id };
    }
  }
  return null;
}

/** 接线表单实时预览：是否匹配已生效规则 */
export function connectionMatchesPreview(
  fromDeviceType: string,
  toDeviceType: string,
  fromPort: ModelPortDefinition | undefined,
  toPort: ModelPortDefinition | undefined,
  cableType: string,
  rules: TerminalRuleLike[],
): string {
  if (!fromPort || !toPort) return '';
  const result = validatePortConnectionWithRules(
    fromDeviceType,
    toDeviceType,
    fromPort,
    toPort,
    cableType,
    rules,
  );
  return result.valid ? `✓ ${result.message}` : result.message;
}

function legacyDevicePairAllowed(
  rules: TerminalRuleLike[],
  fromDeviceType: string,
  toDeviceType: string,
): PortConnectionValidation | null {
  const legacyRules = rules.filter((r) => !isDetailedTerminalRule(r));
  if (legacyRules.length === 0) return null;

  const matched = legacyRules.filter(
    (r) =>
      (ruleDeviceType(r, 'from') === fromDeviceType &&
        ruleDeviceType(r, 'to') === toDeviceType) ||
      (ruleDeviceType(r, 'from') === toDeviceType &&
        ruleDeviceType(r, 'to') === fromDeviceType),
  );

  if (matched.some((r) => !r.allowed)) {
    return { valid: false, message: '端子规则禁止此设备类型组合' };
  }
  return null;
}

function findLegacyAllowedRule(
  rules: TerminalRuleLike[],
  fromDeviceType: string,
  toDeviceType: string,
): TerminalRuleLike | undefined {
  return rules
    .filter((r) => !isDetailedTerminalRule(r) && r.allowed)
    .find(
      (r) =>
        (ruleDeviceType(r, 'from') === fromDeviceType &&
          ruleDeviceType(r, 'to') === toDeviceType) ||
        (ruleDeviceType(r, 'from') === toDeviceType &&
          ruleDeviceType(r, 'to') === fromDeviceType),
    );
}

export function validatePortConnection(
  fromPort: ModelPortDefinition | undefined,
  toPort: ModelPortDefinition | undefined,
  cableType: string,
): PortConnectionValidation {
  if (!fromPort || !toPort) {
    return { valid: false, message: '请选择起始与目标接口' };
  }
  const cable = getCableType(cableType);
  if (!cable) {
    return { valid: false, message: '未知线缆类型' };
  }
  const fromOk = isPortCompatibleWithCable(fromPort.portType, cableType);
  const toOk = isPortCompatibleWithCable(toPort.portType, cableType);
  if (!fromOk || !toOk) {
    return {
      valid: false,
      message: `接口不匹配：${fromPort.label} ↔ ${toPort.label} 不支持 ${cable.label}`,
    };
  }
  return {
    valid: true,
    message: `${fromPort.label} → ${toPort.label}（${cable.label}）接口合规`,
  };
}

export function validatePortConnectionWithRules(
  fromDeviceType: string,
  toDeviceType: string,
  fromPort: ModelPortDefinition | undefined,
  toPort: ModelPortDefinition | undefined,
  cableType: string,
  terminalRules: TerminalRuleLike[],
): PortConnectionValidation {
  if (!fromPort || !toPort) {
    return { valid: false, message: '请选择起始与目标接口' };
  }
  if (!getCableType(cableType)) {
    return { valid: false, message: '未知线缆类型' };
  }

  if (terminalRules.length === 0) {
    return {
      valid: false,
      message: '尚未配置端子规则，请先在「端子规则」中添加并确定后再接线',
    };
  }

  const detailedRules = terminalRules.filter(isDetailedTerminalRule);
  const matchingRules = detailedRules.filter((r) =>
    connectionMatchesTerminalRule(
      r,
      fromDeviceType,
      toDeviceType,
      fromPort,
      toPort,
      cableType,
    ),
  );

  if (matchingRules.length > 0) {
    const allowed = matchingRules.find((r) => r.allowed);
    if (allowed) {
      return {
        valid: true,
        message: `符合端子规则：${allowed.note}`,
      };
    }
    return {
      valid: false,
      message: `端子规则禁止：${matchingRules[0].note}`,
    };
  }

  const legacy = legacyDevicePairAllowed(terminalRules, fromDeviceType, toDeviceType);
  if (legacy && !legacy.valid) return legacy;

  const legacyAllowed = findLegacyAllowedRule(terminalRules, fromDeviceType, toDeviceType);
  if (legacyAllowed) {
    const base = validatePortConnection(fromPort, toPort, cableType);
    return {
      valid: true,
      message: base.valid
        ? `${base.message}；符合端子规则：${legacyAllowed.note}`
        : `符合端子规则：${legacyAllowed.note}`,
    };
  }

  if (detailedRules.length > 0) {
    const cable = getCableType(cableType);
    const sameCableRules = detailedRules.filter(
      (r) => devicePairMatches(r, fromDeviceType, toDeviceType) && r.cableType === cableType,
    );
    if (sameCableRules.length > 0) {
      const expects = sameCableRules
        .filter((r) => r.allowed)
        .map((r) => `${formatRulePortSide(r, 'from')} ↔ ${formatRulePortSide(r, 'to')}`)
        .join('；');
      return {
        valid: false,
        message:
          `端子与规则不一致：当前 ${fromPort.label}(${fromPort.portType}) ↔ ` +
          `${toPort.label}(${toPort.portType})，${cable?.label ?? cableType} 规则要求 ${expects || '见规则列表'}`,
      };
    }

    const samePairRules = detailedRules.filter((r) =>
      devicePairMatches(r, fromDeviceType, toDeviceType),
    );
    if (samePairRules.length > 0) {
      const cables = [
        ...new Set(
          samePairRules.map((r) => getCableType(r.cableType ?? '')?.label ?? r.cableType),
        ),
      ];
      return {
        valid: false,
        message: `该设备对已配置 ${cables.join('、')} 规则，请将线缆改为「${cables.join('」或「')}」并选择对应电源/网口端子`,
      };
    }
  }

  return {
    valid: false,
    message: '未找到匹配的端子规则，请先在「端子规则」中配置对应设备、端子类型与线缆',
  };
}

function isDetailedCableTrayRule(rule: CableTrayRuleLike): boolean {
  return !!(rule.fromDeviceType && rule.toDeviceType && rule.cableType);
}

function trayRuleMatches(
  rule: CableTrayRuleLike,
  fromDeviceType: string,
  toDeviceType: string,
  cableType: string,
): boolean {
  if (!isDetailedCableTrayRule(rule)) return false;
  const forward =
    rule.fromDeviceType === fromDeviceType &&
    rule.toDeviceType === toDeviceType &&
    rule.cableType === cableType;
  const reverse =
    rule.fromDeviceType === toDeviceType &&
    rule.toDeviceType === fromDeviceType &&
    rule.cableType === cableType;
  return forward || reverse;
}

export function validateCableTrayPath(
  fromDeviceType: string,
  toDeviceType: string,
  cableType: string,
  pathMode: 'direct' | 'tray',
  cableTrayRules: CableTrayRuleLike[],
  options?: { sceneHasTray?: boolean },
): PortConnectionValidation {
  if (pathMode !== 'tray') {
    return { valid: true, message: '直连走线' };
  }

  if (options?.sceneHasTray) {
    const enabled = cableTrayRules.filter((r) => r.enabled);
    if (enabled.length === 0) {
      return { valid: true, message: '线槽归置：沿场景线槽自动走线' };
    }
  }

  const enabled = cableTrayRules.filter((r) => r.enabled);
  if (enabled.length === 0) {
    return { valid: false, message: '未配置可用的线槽规则，请在线槽面板配置或于场景中添加线槽' };
  }

  const detailed = enabled.filter(isDetailedCableTrayRule);
  if (detailed.length > 0) {
    const matched = detailed.find((r) =>
      trayRuleMatches(r, fromDeviceType, toDeviceType, cableType),
    );
    if (!matched) {
      if (options?.sceneHasTray) {
        return { valid: true, message: '线槽归置：沿场景线槽自动走线' };
      }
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

export function getPortWorldPosition(
  objPos: { x: number; y: number; z: number },
  objRot: { x: number; y: number; z: number },
  objScale: { x: number; y: number; z: number },
  portLocal: { x: number; y: number; z: number },
): THREE.Vector3 {
  const v = new THREE.Vector3(
    portLocal.x * objScale.x,
    portLocal.y * objScale.y,
    portLocal.z * objScale.z,
  );
  v.applyEuler(new THREE.Euler(objRot.x, objRot.y, objRot.z, 'XYZ'));
  v.add(new THREE.Vector3(objPos.x, objPos.y, objPos.z));
  return v;
}

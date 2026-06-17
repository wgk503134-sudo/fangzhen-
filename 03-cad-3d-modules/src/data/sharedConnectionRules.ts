import {
  getConnectableDeviceTypeOptions,
  getPortTypeOptionsForDeviceType,
  validateTerminalRulePorts,
  DEVICE_TYPE_LABELS,
} from '@/data/threeModelManifest';
import {
  getCadConnectableDeviceTypeOptions,
  getCadPortTypeOptionsForDeviceType,
  validateCadTerminalRulePorts,
  CAD_DEVICE_TYPE_LABELS,
} from '@/data/cadDevicePorts';
import {
  findToolByDeviceType,
  isToolDeviceType,
  TOOL_DEVICE_TYPE_LABELS,
} from '@/data/toolModels';
import {
  DEFAULT_TERMINAL_RULES,
  DEFAULT_CABLE_TRAY_RULES,
} from '@/data/threeModels';
import { CABLE_TYPES } from '@/utils/threePortRules';

/** 3D + CAD 共用线缆/连线类型选项 */
export const SHARED_CABLE_TYPE_OPTIONS = [
  ...CABLE_TYPES,
  { value: 'coax', label: '同轴线' },
];

export type { TerminalRuleLike, CableTrayRuleLike } from '@/utils/threePortRules';

/** 3D / CAD 共用的端子规则（以 3D 字段为准，cableType 为线缆类型） */
export interface SharedTerminalRule {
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
}

export interface SharedCableTrayRule {
  id: string;
  name: string;
  routing: string;
  capacity: number;
  enabled: boolean;
  fromDeviceType?: string;
  toDeviceType?: string;
  cableType?: string;
}

export const DEFAULT_SHARED_TERMINAL_RULES: SharedTerminalRule[] = JSON.parse(
  JSON.stringify(DEFAULT_TERMINAL_RULES),
);
export const DEFAULT_SHARED_CABLE_TRAY_RULES: SharedCableTrayRule[] = JSON.parse(
  JSON.stringify(DEFAULT_CABLE_TRAY_RULES),
);

export function normalizePortTypeForDevice(deviceType: string, portType?: string): string | undefined {
  if (!portType) return portType;
  if (deviceType === 'SWITCH' && portType === 'eth') return 'lan';
  // 旧规则：弱电箱统一写成 power 时，取电场景默认指电源输出
  if (deviceType === 'POWER' && portType === 'power') return 'power_out';
  return portType;
}

export function normalizeTerminalRule(rule: SharedTerminalRule): SharedTerminalRule {
  const fromDeviceType = rule.fromDeviceType ?? rule.fromType;
  const toDeviceType = rule.toDeviceType ?? rule.toType;
  const cableType =
    rule.cableType ??
    (rule as { connectionType?: string }).connectionType;
  return {
    ...rule,
    fromDeviceType,
    toDeviceType,
    fromType: fromDeviceType,
    toType: toDeviceType,
    cableType,
    fromPortType: normalizePortTypeForDevice(fromDeviceType, rule.fromPortType),
    toPortType: normalizePortTypeForDevice(toDeviceType, rule.toPortType),
  };
}

export function normalizeTerminalRules(rules: SharedTerminalRule[]): SharedTerminalRule[] {
  return rules.map(normalizeTerminalRule);
}

export function normalizeCableTrayRule(rule: SharedCableTrayRule): SharedCableTrayRule {
  const cableType =
    rule.cableType ?? (rule as { connectionType?: string }).connectionType;
  return { ...rule, cableType };
}

/** 合并 3D / CAD 设备类型（规则配置共用）；施工工具不参与端子/线槽规则配置 */
export function getSharedConnectableDeviceTypeOptions(
  _sceneToolOptions: Array<{ value: string; label: string }> = [],
) {
  const map = new Map<string, string>();
  for (const d of getConnectableDeviceTypeOptions()) {
    if (isToolDeviceType(d.value)) continue;
    map.set(d.value, d.label);
  }
  for (const d of getCadConnectableDeviceTypeOptions()) {
    if (isToolDeviceType(d.value)) continue;
    if (!map.has(d.value)) map.set(d.value, d.label);
  }
  return [...map.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, 'zh-CN'));
}

function getToolPortTypeOptions(_deviceType: string) {
  return [];
}

function getToolCadPortTypeOptions(_deviceType: string) {
  return [];
}

function validateToolSidePorts(input: {
  fromDeviceType: string;
  fromPortType: string;
  toDeviceType: string;
  toPortType: string;
}): { valid: boolean; message: string } | null {
  if (isToolDeviceType(input.fromDeviceType) || isToolDeviceType(input.toDeviceType)) {
    return { valid: true, message: '工具模型直连' };
  }
  return null;
}

export function getSharedDeviceTypeLabel(deviceType: string): string {
  return (
    DEVICE_TYPE_LABELS[deviceType] ??
    CAD_DEVICE_TYPE_LABELS[deviceType] ??
    TOOL_DEVICE_TYPE_LABELS[deviceType] ??
    deviceType
  );
}

/** 优先 3D 模型清单，否则 CAD 端子表，否则场景工具 */
export function getSharedPortTypeOptionsForDeviceType(deviceType: string) {
  const toolOpts = getToolPortTypeOptions(deviceType);
  if (toolOpts.length > 0) return toolOpts;

  const threeOpts = getPortTypeOptionsForDeviceType(deviceType);
  if (threeOpts.length > 0) return threeOpts;

  const cadToolOpts = getToolCadPortTypeOptions(deviceType);
  if (cadToolOpts.length > 0) return cadToolOpts;

  return getCadPortTypeOptionsForDeviceType(deviceType);
}

export function validateSharedTerminalRulePorts(input: {
  fromDeviceType: string;
  fromPortType: string;
  toDeviceType: string;
  toPortType: string;
}): { valid: boolean; message: string } {
  const toolCheck = validateToolSidePorts(input);
  if (toolCheck && !toolCheck.valid) return toolCheck;

  const fromIsTool = !!findToolByDeviceType(input.fromDeviceType);
  const toIsTool = !!findToolByDeviceType(input.toDeviceType);

  if (fromIsTool && toIsTool) {
    return toolCheck ?? { valid: true, message: '工具接口校验通过' };
  }

  const threeCheck = validateTerminalRulePorts(input);
  if (threeCheck.valid) return threeCheck;
  const cadCheck = validateCadTerminalRulePorts(input);
  if (cadCheck.valid) return cadCheck;

  if (toolCheck?.valid && (fromIsTool || toIsTool)) {
    return toolCheck;
  }

  return threeCheck.message.length <= cadCheck.message.length ? threeCheck : cadCheck;
}

export function migrateLegacyTrayRules(raw: SharedCableTrayRule[]): SharedCableTrayRule[] {
  return raw.map(normalizeCableTrayRule);
}

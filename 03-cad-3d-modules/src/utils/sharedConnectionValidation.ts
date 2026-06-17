import type { ConnectionType } from '@/data/cadDevices';
import { CAD_DEVICE_PORTS } from '@/data/cadDevicePorts';
import { resolvePortsForConnection } from '@/data/cadConnectionRules';
import type { ModelPortDefinition } from '@/data/threeModelManifest';
import {
  validatePortConnectionWithRules,
  validateCableTrayPath,
  suggestPortsFromTerminalRules,
  type TerminalRuleLike,
  type CableTrayRuleLike,
} from '@/utils/threePortRules';

export function stubPort(portType: string, label?: string): ModelPortDefinition {
  return {
    id: portType,
    label: label ?? portType,
    portType,
    position: { x: 0, y: 0, z: 0 },
  };
}

/** CAD 画布连线：与 3D 共用端子/线槽规则校验 */
export function validateCadConnectionWithSharedRules(
  fromDeviceType: string,
  toDeviceType: string,
  fromPortType: string,
  toPortType: string,
  cableType: string,
  terminalRules: TerminalRuleLike[],
  cableTrayRules: CableTrayRuleLike[],
  pathMode: 'direct' | 'tray' = 'direct',
  options?: { sceneHasTray?: boolean },
) {
  const portValidation = validatePortConnectionWithRules(
    fromDeviceType,
    toDeviceType,
    stubPort(fromPortType),
    stubPort(toPortType),
    cableType,
    terminalRules,
  );
  if (!portValidation.valid) return portValidation;

  const trayValidation = validateCableTrayPath(
    fromDeviceType,
    toDeviceType,
    cableType,
    pathMode,
    cableTrayRules,
    options,
  );
  if (!trayValidation.valid) return trayValidation;

  return {
    valid: true,
    message: `${portValidation.message}；${trayValidation.message}`,
  };
}

/** 规则中的 connectionType（旧 CAD 字段）统一为 cableType */
export function ruleCableType(rule: {
  cableType?: string;
  connectionType?: string;
}): string | undefined {
  return rule.cableType ?? rule.connectionType;
}

function cadPortsToModelPorts(deviceType: string): ModelPortDefinition[] {
  return (CAD_DEVICE_PORTS[deviceType] ?? []).map((p) => ({
    id: p.id,
    label: p.label,
    portType: p.portType,
    position: { x: 0, y: 0, z: 0 },
  }));
}

function ruleDevicePairMatches(
  rule: TerminalRuleLike,
  fromDeviceType: string,
  toDeviceType: string,
): boolean {
  const from = rule.fromDeviceType ?? (rule as { fromType?: string }).fromType;
  const to = rule.toDeviceType ?? (rule as { toType?: string }).toType;
  return (
    (from === fromDeviceType && to === toDeviceType) ||
    (from === toDeviceType && to === fromDeviceType)
  );
}

/** 从共享端子规则推断线缆类型（优先侧栏默认类型） */
export function suggestCableTypeFromSharedRules(
  fromDeviceType: string,
  toDeviceType: string,
  terminalRules: TerminalRuleLike[],
  preferred?: string,
): string | null {
  const matching = terminalRules.filter(
    (r) => r.allowed && r.cableType && ruleDevicePairMatches(r, fromDeviceType, toDeviceType),
  );
  if (matching.length === 0) return null;

  if (preferred) {
    const hit = matching.find((r) => r.cableType === preferred);
    if (hit?.cableType) return hit.cableType;
  }

  const detailed = matching.find((r) => r.fromPortType && r.toPortType);
  return detailed?.cableType ?? matching[0]?.cableType ?? null;
}

/** 按共享端子规则解析 CAD 连线端子 */
export function resolveCadPortsFromSharedRules(
  fromDeviceType: string,
  toDeviceType: string,
  cableType: string,
  terminalRules: TerminalRuleLike[],
): { fromPortType: string; toPortType: string } | null {
  const fromPorts = cadPortsToModelPorts(fromDeviceType);
  const toPorts = cadPortsToModelPorts(toDeviceType);
  const suggested = suggestPortsFromTerminalRules(
    fromDeviceType,
    toDeviceType,
    fromPorts,
    toPorts,
    cableType,
    terminalRules,
  );
  if (!suggested) return null;

  const fp = fromPorts.find((p) => p.id === suggested.fromPortId);
  const tp = toPorts.find((p) => p.id === suggested.toPortId);
  if (!fp || !tp) return null;
  return { fromPortType: fp.portType, toPortType: tp.portType };
}

/** CAD 画布连线：线缆类型 + 端子（共享规则优先） */
export function resolveCadConnectionParams(
  fromDeviceType: string,
  toDeviceType: string,
  terminalRules: TerminalRuleLike[],
  options?: {
    connectionType?: ConnectionType;
    fromPortType?: string;
    toPortType?: string;
    defaultConnectionType?: ConnectionType;
  },
): { cableType: ConnectionType; fromPortType: string; toPortType: string } | null {
  let cableType = options?.connectionType;

  if (!cableType) {
    cableType = (
      suggestCableTypeFromSharedRules(
        fromDeviceType,
        toDeviceType,
        terminalRules,
        options?.defaultConnectionType,
      ) ?? options?.defaultConnectionType
    ) as ConnectionType | undefined;
  }

  if (!cableType) return null;

  const resolved =
    options?.fromPortType && options?.toPortType
      ? { fromPortType: options.fromPortType, toPortType: options.toPortType }
      : resolveCadPortsFromSharedRules(fromDeviceType, toDeviceType, cableType, terminalRules) ??
        resolvePortsForConnection(fromDeviceType, toDeviceType, cableType);

  if (!resolved) return null;
  return { cableType, ...resolved };
}

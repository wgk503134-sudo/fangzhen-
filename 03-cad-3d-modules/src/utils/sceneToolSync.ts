import { findToolByDeviceType } from '@/data/toolModels';
import { getDeviceTypeForSceneObject } from '@/utils/sceneObjectDeviceType';
import type { SceneObjectDeviceLike } from '@/utils/sceneObjectDeviceType';
import { useSceneToolRegistry } from '@/stores/sceneToolRegistry';
import type { LogicRule } from '@/stores/threeDemo';

export function collectToolDeviceTypesFromSceneObjects(
  objects: SceneObjectDeviceLike[],
): string[] {
  return [
    ...new Set(
      objects
        .map((o) => getDeviceTypeForSceneObject(o))
        .filter((dt) => findToolByDeviceType(dt)),
    ),
  ];
}

export function syncThreeToolRegistry(objects: SceneObjectDeviceLike[]) {
  const registry = useSceneToolRegistry();
  registry.syncSourceDeviceTypes(collectToolDeviceTypesFromSceneObjects(objects), '3d');
}

export function syncCadToolRegistry(deviceTypes: string[]) {
  const registry = useSceneToolRegistry();
  registry.syncSourceDeviceTypes(
    deviceTypes.filter((dt) => findToolByDeviceType(dt)),
    'cad',
  );
}

export function mergeToolLogicRules(
  logicRules: LogicRule[],
  toolDeviceTypes: string[],
): LogicRule[] {
  const merged = [...logicRules];
  for (const dt of toolDeviceTypes) {
    const tool = findToolByDeviceType(dt);
    if (!tool) continue;
    for (const rule of tool.logicRules) {
      if (!merged.some((r) => r.id === rule.id)) {
        merged.push({ ...rule });
      }
    }
  }
  return merged;
}

export function ensureToolLogicRules(
  logicRules: LogicRule[],
  toolDeviceTypes: string[],
): LogicRule[] {
  return mergeToolLogicRules(logicRules, toolDeviceTypes);
}

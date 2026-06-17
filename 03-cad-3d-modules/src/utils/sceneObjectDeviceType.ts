import { getDeviceTypeForManifest } from '@/data/threeModelManifest';
import { findToolById } from '@/data/toolModels';

export interface SceneObjectDeviceLike {
  manifestId?: string;
  deviceType?: string;
  recognizedToolId?: string;
}

/** 解析场景对象对应的规则/连线设备类型 */
export function getDeviceTypeForSceneObject(obj: SceneObjectDeviceLike): string {
  if (obj.deviceType) return obj.deviceType;
  if (obj.recognizedToolId) {
    const tool = findToolById(obj.recognizedToolId);
    if (tool) return tool.deviceType;
  }
  return getDeviceTypeForManifest(obj.manifestId ?? '');
}

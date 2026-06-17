import * as THREE from 'three';
import { findManifest } from '@/data/threeModelManifest';

const _childBox = new THREE.Box3();
const _center = new THREE.Vector3();
const _dir = new THREE.Vector3();

/** 仅统计可见网格，排除端子标记与标签 */
export function computeMeshWorldBounds(object: THREE.Object3D): THREE.Box3 {
  const bounds = new THREE.Box3();
  let hasMesh = false;
  object.traverse((child) => {
    if (child.userData.isPortMarker || child.userData.isLabel) return;
    if (!(child as THREE.Mesh).isMesh) return;
    _childBox.setFromObject(child);
    if (_childBox.isEmpty()) return;
    if (!hasMesh) {
      bounds.copy(_childBox);
      hasMesh = true;
    } else {
      bounds.union(_childBox);
    }
  });
  if (!hasMesh) {
    bounds.setFromObject(object);
  }
  return bounds;
}

/** 世界空间 AABB 上朝向目标点的表面锚点 */
export function getSurfacePointFromBoxToward(box: THREE.Box3, towardWorld: THREE.Vector3): THREE.Vector3 {
  if (box.isEmpty()) {
    return towardWorld.clone();
  }
  box.getCenter(_center);
  _dir.subVectors(towardWorld, _center);
  if (_dir.lengthSq() < 1e-8) {
    _dir.set(0, 1, 0);
  } else {
    _dir.normalize();
  }

  const { min, max } = box;
  let t = Infinity;
  if (_dir.x > 0) t = Math.min(t, (max.x - _center.x) / _dir.x);
  else if (_dir.x < 0) t = Math.min(t, (min.x - _center.x) / _dir.x);
  if (_dir.y > 0) t = Math.min(t, (max.y - _center.y) / _dir.y);
  else if (_dir.y < 0) t = Math.min(t, (min.y - _center.y) / _dir.y);
  if (_dir.z > 0) t = Math.min(t, (max.z - _center.z) / _dir.z);
  else if (_dir.z < 0) t = Math.min(t, (min.z - _center.z) / _dir.z);

  if (!Number.isFinite(t) || t <= 0) {
    return _center.clone();
  }
  return _center.clone().add(_dir.multiplyScalar(t));
}

export function getSurfacePointOnObjectToward(object: THREE.Object3D, towardWorld: THREE.Vector3): THREE.Vector3 {
  return getSurfacePointFromBoxToward(computeMeshWorldBounds(object), towardWorld);
}

/** 模型尚未加载到场景时的包围盒估计（与 transform 一致） */
export function estimateSceneObjectWorldBox(obj: {
  manifestId?: string;
  templateId?: string;
  position: { x: number; y: number; z: number };
  scale: { x: number; y: number; z: number };
}): THREE.Box3 {
  const manifest = findManifest(obj.manifestId ?? obj.templateId ?? '');
  const ds = manifest?.defaultScale ?? { x: 1, y: 1, z: 1 };
  const size = new THREE.Vector3(
    Math.max(0.08, ds.x * obj.scale.x),
    Math.max(0.08, ds.y * obj.scale.y),
    Math.max(0.08, ds.z * obj.scale.z),
  );
  const center = new THREE.Vector3(
    obj.position.x,
    obj.position.y + size.y * 0.5,
    obj.position.z,
  );
  return new THREE.Box3().setFromCenterAndSize(center, size);
}

export function resolveSceneObjectAnchor(params: {
  object: {
    manifestId?: string;
    templateId?: string;
    position: { x: number; y: number; z: number };
    rotation: { x: number; y: number; z: number };
    scale: { x: number; y: number; z: number };
  };
  portLocal?: { x: number; y: number; z: number };
  towardWorld: THREE.Vector3;
  mesh?: THREE.Object3D | null;
  portWorld?: THREE.Vector3;
}): THREE.Vector3 {
  if (params.portWorld) {
    return params.portWorld.clone();
  }
  if (params.mesh) {
    return getSurfacePointOnObjectToward(params.mesh, params.towardWorld);
  }
  return getSurfacePointFromBoxToward(
    estimateSceneObjectWorldBox(params.object),
    params.towardWorld,
  );
}

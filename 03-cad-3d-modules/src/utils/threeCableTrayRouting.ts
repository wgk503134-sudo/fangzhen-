import * as THREE from 'three';

/** 与 procedural-cable-tray 模型一致的本地尺寸 */
export const CABLE_TRAY_MODEL_LENGTH = 3;
export const CABLE_TRAY_RUNWAY_LOCAL_Y = 0.12;

export interface CableTrayObjectLike {
  id?: string;
  manifestId?: string;
  templateId?: string;
  name: string;
  position: { x: number; y: number; z: number };
  rotation?: { x: number; y: number; z: number };
  scale: { x: number; y: number; z: number };
}

export function isCableTrayObject(obj: CableTrayObjectLike): boolean {
  return (
    obj.manifestId === 'cable-tray' ||
    obj.templateId === 'cable-tray' ||
    obj.templateId === 'mdl-tray' ||
    obj.name.includes('线槽')
  );
}

export function sceneHasCableTray(objects: CableTrayObjectLike[]): boolean {
  return objects.some(isCableTrayObject);
}

function localToWorld(
  obj: CableTrayObjectLike,
  local: THREE.Vector3,
): THREE.Vector3 {
  const rot = obj.rotation ?? { x: 0, y: 0, z: 0 };
  const v = new THREE.Vector3(
    local.x * obj.scale.x,
    local.y * obj.scale.y,
    local.z * obj.scale.z,
  );
  v.applyEuler(new THREE.Euler(rot.x, rot.y, rot.z, 'XYZ'));
  v.add(new THREE.Vector3(obj.position.x, obj.position.y, obj.position.z));
  return v;
}

/** 线槽走线面（本地 X 轴方向）在世界坐标下的线段 */
export function getTrayRunwaySegment(obj: CableTrayObjectLike): {
  start: THREE.Vector3;
  end: THREE.Vector3;
} {
  const half = CABLE_TRAY_MODEL_LENGTH / 2;
  return {
    start: localToWorld(obj, new THREE.Vector3(-half, CABLE_TRAY_RUNWAY_LOCAL_Y, 0)),
    end: localToWorld(obj, new THREE.Vector3(half, CABLE_TRAY_RUNWAY_LOCAL_Y, 0)),
  };
}

export function projectPointOntoSegment(
  point: THREE.Vector3,
  segStart: THREE.Vector3,
  segEnd: THREE.Vector3,
): THREE.Vector3 {
  const line = segEnd.clone().sub(segStart);
  const lenSq = line.lengthSq();
  if (lenSq < 1e-8) return segStart.clone();
  const t = Math.max(0, Math.min(1, point.clone().sub(segStart).dot(line) / lenSq));
  return segStart.clone().add(line.multiplyScalar(t));
}

export function findBestCableTrayForRoute(
  start: THREE.Vector3,
  end: THREE.Vector3,
  objects: CableTrayObjectLike[],
): CableTrayObjectLike | null {
  const trays = objects.filter(isCableTrayObject);
  if (!trays.length) return null;

  const mid = start.clone().add(end).multiplyScalar(0.5);
  let best: CableTrayObjectLike | null = null;
  let bestScore = Infinity;

  for (const tray of trays) {
    const seg = getTrayRunwaySegment(tray);
    const proj = projectPointOntoSegment(mid, seg.start, seg.end);
    const score = mid.distanceTo(proj);
    if (score < bestScore) {
      bestScore = score;
      best = tray;
    }
  }
  return best;
}

function dedupePathPoints(points: THREE.Vector3[], epsilon = 0.008): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (!last || last.distanceTo(p) > epsilon) out.push(p);
  }
  return out;
}

/**
 * 沿场景线槽走线：设备端口 → 垂直上升至线槽 → 沿线槽 → 垂直下降至目标端口
 */
export function buildCableTrayRoutePoints(
  start: THREE.Vector3,
  end: THREE.Vector3,
  objects: CableTrayObjectLike[],
): THREE.Vector3[] | null {
  const tray = findBestCableTrayForRoute(start, end, objects);
  if (!tray) return null;

  const seg = getTrayRunwaySegment(tray);
  const projStart = projectPointOntoSegment(start, seg.start, seg.end);
  const projEnd = projectPointOntoSegment(end, seg.start, seg.end);

  const runwayYStart = projStart.y;
  const runwayYEnd = projEnd.y;

  const points: THREE.Vector3[] = [start.clone()];

  const riseAtDevice = new THREE.Vector3(start.x, runwayYStart, start.z);
  if (start.distanceTo(riseAtDevice) > 0.008) {
    points.push(riseAtDevice);
  }

  if (riseAtDevice.distanceTo(projStart) > 0.008) {
    points.push(projStart.clone());
  }

  if (projStart.distanceTo(projEnd) > 0.008) {
    points.push(projEnd.clone());
  }

  const dropAtDevice = new THREE.Vector3(end.x, runwayYEnd, end.z);
  if (projEnd.distanceTo(dropAtDevice) > 0.008) {
    points.push(dropAtDevice);
  }

  if (dropAtDevice.distanceTo(end) > 0.008 || points.length === 1) {
    points.push(end.clone());
  }

  return dedupePathPoints(points);
}

export function shouldRouteViaCableTray(
  pathMode: 'direct' | 'tray' | undefined,
  objects: CableTrayObjectLike[],
): boolean {
  if (pathMode === 'direct') return false;
  if (pathMode === 'tray') return true;
  return sceneHasCableTray(objects);
}

export function buildConnectionPathPoints(input: {
  start: THREE.Vector3;
  end: THREE.Vector3;
  pathMode?: 'direct' | 'tray';
  objects: CableTrayObjectLike[];
}): THREE.Vector3[] {
  const { start, end, pathMode, objects } = input;
  if (shouldRouteViaCableTray(pathMode, objects)) {
    const trayPath = buildCableTrayRoutePoints(start, end, objects);
    if (trayPath && trayPath.length >= 2) return trayPath;
  }
  return [start.clone(), end.clone()];
}

export function getTrayRoutingHint(objects: CableTrayObjectLike[]): string {
  if (!sceneHasCableTray(objects)) {
    return '场景无线槽，走线将使用直连模式';
  }
  const tray = objects.find(isCableTrayObject);
  return tray
    ? `场景已放置「${tray.name}」，线槽归置时将自动贴合线槽走线面`
    : '场景含线槽，可走线槽归置';
}

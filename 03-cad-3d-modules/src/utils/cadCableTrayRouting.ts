import type { CadElement, ConnectionEl, DeviceEl } from '@/stores/cad';

export interface CadPoint {
  x: number;
  y: number;
}

export const CAD_DEVICE_SIZE = 48;
export const CAD_DEVICE_HALF = CAD_DEVICE_SIZE / 2;

/** 线槽图例走线面（与 cadLegendSymbols tray 样式一致） */
const CAD_TRAY_RUNWAY_Y = 24;
const CAD_TRAY_RUNWAY_X1 = 8;
const CAD_TRAY_RUNWAY_X2 = 40;
const CAD_TRAY_LIFT = 18;
const CAD_LANE_SPACING = 6;
const CAD_DEVICE_JOG = 4;
const CAD_INTERVAL_GAP = 4;

interface RouteSpec {
  connectionId: string;
  start: CadPoint;
  end: CadPoint;
  pathMode: 'direct' | 'tray';
  trayId: string | null;
  spanMin: number;
  spanMax: number;
  busAxis: 'horizontal' | 'vertical';
  busCoord: number;
}

export function getCadDeviceCenter(dev: { x: number; y: number }) {
  return { cx: dev.x + CAD_DEVICE_HALF, cy: dev.y + CAD_DEVICE_HALF };
}

/** 图例外框边缘上朝向另一点的锚点（连线贴到设备图例边界） */
export function getCadDeviceEdgePoint(
  dev: { x: number; y: number },
  toward: { x: number; y: number },
): CadPoint {
  const center = getCadDeviceCenter(dev);
  const dx = toward.x - center.cx;
  const dy = toward.y - center.cy;
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) {
    return { x: center.cx, y: dev.y };
  }

  const left = dev.x;
  const right = dev.x + CAD_DEVICE_SIZE;
  const top = dev.y;
  const bottom = dev.y + CAD_DEVICE_SIZE;

  let t = Infinity;
  if (dx > 0) t = Math.min(t, (right - center.cx) / dx);
  else if (dx < 0) t = Math.min(t, (left - center.cx) / dx);
  if (dy > 0) t = Math.min(t, (bottom - center.cy) / dy);
  else if (dy < 0) t = Math.min(t, (top - center.cy) / dy);

  if (!Number.isFinite(t) || t <= 0) {
    return { x: center.cx, y: center.cy };
  }
  return {
    x: center.cx + dx * t,
    y: center.cy + dy * t,
  };
}

export function getCadConnectionAnchors(
  from: { x: number; y: number },
  to: { x: number; y: number },
): { start: CadPoint; end: CadPoint } {
  const fromCenter = getCadDeviceCenter(from);
  const toCenter = getCadDeviceCenter(to);
  return {
    start: getCadDeviceEdgePoint(from, { x: toCenter.cx, y: toCenter.cy }),
    end: getCadDeviceEdgePoint(to, { x: fromCenter.cx, y: fromCenter.cy }),
  };
}

export function sceneHasCableTray(elements: CadElement[]): boolean {
  return elements.some((e) => e.type === 'device' && e.deviceType === 'CABLE_TRAY');
}

export function findCableTrays(elements: CadElement[]): DeviceEl[] {
  return elements.filter(
    (e): e is DeviceEl => e.type === 'device' && e.deviceType === 'CABLE_TRAY',
  );
}

export function getCadTrayRunwaySegment(tray: DeviceEl): { start: CadPoint; end: CadPoint } {
  return {
    start: { x: tray.x + CAD_TRAY_RUNWAY_X1, y: tray.y + CAD_TRAY_RUNWAY_Y },
    end: { x: tray.x + CAD_TRAY_RUNWAY_X2, y: tray.y + CAD_TRAY_RUNWAY_Y },
  };
}

function projectPointOntoSegment(
  point: CadPoint,
  segStart: CadPoint,
  segEnd: CadPoint,
): CadPoint {
  const dx = segEnd.x - segStart.x;
  const dy = segEnd.y - segStart.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return { ...segStart };
  const t = Math.max(
    0,
    Math.min(1, ((point.x - segStart.x) * dx + (point.y - segStart.y) * dy) / lenSq),
  );
  return { x: segStart.x + dx * t, y: segStart.y + dy * t };
}

function findBestCadCableTrayForRoute(
  start: CadPoint,
  end: CadPoint,
  elements: CadElement[],
): DeviceEl | null {
  const trays = findCableTrays(elements);
  if (!trays.length) return null;

  const mid = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
  let best = trays[0];
  let bestScore = Infinity;

  for (const tray of trays) {
    const seg = getCadTrayRunwaySegment(tray);
    const proj = projectPointOntoSegment(mid, seg.start, seg.end);
    const score = Math.hypot(mid.x - proj.x, mid.y - proj.y);
    if (score < bestScore) {
      bestScore = score;
      best = tray;
    }
  }
  return best;
}

function dedupePathPoints(points: CadPoint[], epsilon = 1): CadPoint[] {
  const out: CadPoint[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > epsilon) {
      out.push(p);
    }
  }
  return out;
}

function pushIfFar(points: CadPoint[], point: CadPoint, epsilon = 1) {
  const last = points[points.length - 1];
  if (!last || Math.hypot(last.x - point.x, last.y - point.y) > epsilon) {
    points.push(point);
  }
}

function intervalsOverlap(aMin: number, aMax: number, bMin: number, bMax: number): boolean {
  return aMin <= bMax + CAD_INTERVAL_GAP && aMax >= bMin - CAD_INTERVAL_GAP;
}

/** 区间分层：重叠区段分配到不同 lane，减少同层走线重叠 */
function assignLanesBySpan(items: RouteSpec[]): Map<string, { lane: number; laneCount: number }> {
  const sorted = [...items].sort(
    (a, b) => a.spanMin - b.spanMin || a.spanMax - b.spanMax || a.connectionId.localeCompare(b.connectionId),
  );
  const lanes: RouteSpec[][] = [];
  const result = new Map<string, { lane: number; laneCount: number }>();

  for (const item of sorted) {
    let placed = false;
    for (let i = 0; i < lanes.length; i++) {
      const conflict = lanes[i]!.some((prev) =>
        intervalsOverlap(prev.spanMin, prev.spanMax, item.spanMin, item.spanMax),
      );
      if (!conflict) {
        lanes[i]!.push(item);
        placed = true;
        break;
      }
    }
    if (!placed) lanes.push([item]);
  }

  for (let i = 0; i < lanes.length; i++) {
    for (const item of lanes[i]!) {
      result.set(item.connectionId, { lane: i, laneCount: lanes.length });
    }
  }
  return result;
}

function laneOffset(lane: number, laneCount: number): number {
  return (lane - (laneCount - 1) / 2) * CAD_LANE_SPACING;
}

function buildTrayRoutedPath(
  start: CadPoint,
  end: CadPoint,
  tray: DeviceEl,
  lane: number,
  laneCount: number,
): CadPoint[] {
  const seg = getCadTrayRunwaySegment(tray);
  const projEnd = projectPointOntoSegment(end, seg.start, seg.end);
  const off = laneOffset(lane, laneCount);
  const runwayY = seg.start.y + off;
  const startJog = off * (CAD_DEVICE_JOG / CAD_LANE_SPACING);
  const endJog = -startJog;
  const liftPad = CAD_TRAY_LIFT + Math.abs(off) * 0.35;

  const points: CadPoint[] = [start];

  const stemX = start.x + startJog;
  pushIfFar(points, { x: stemX, y: start.y });
  pushIfFar(points, { x: stemX, y: start.y - liftPad });
  pushIfFar(points, { x: stemX, y: runwayY });
  pushIfFar(points, { x: projEnd.x + endJog, y: runwayY });
  pushIfFar(points, { x: end.x + endJog, y: end.y - liftPad });
  pushIfFar(points, end);

  return dedupePathPoints(points);
}

function buildDirectRoutedPath(
  start: CadPoint,
  end: CadPoint,
  lane: number,
  laneCount: number,
  busAxis: 'horizontal' | 'vertical',
): CadPoint[] {
  const off = laneOffset(lane, laneCount);
  const points: CadPoint[] = [start];

  if (busAxis === 'horizontal') {
    const busY = (start.y + end.y) / 2 + off;
    pushIfFar(points, { x: start.x, y: busY });
    pushIfFar(points, { x: end.x, y: busY });
  } else {
    const busX = (start.x + end.x) / 2 + off;
    pushIfFar(points, { x: busX, y: start.y });
    pushIfFar(points, { x: busX, y: end.y });
  }

  pushIfFar(points, end);
  return dedupePathPoints(points);
}

/** 与 3D shouldRouteViaCableTray 一致：场景有线槽时默认走线槽 */
export function shouldRouteViaCadCableTray(
  pathMode: 'direct' | 'tray' | undefined,
  elements: CadElement[],
): boolean {
  if (pathMode === 'direct') return false;
  if (pathMode === 'tray') return true;
  return sceneHasCableTray(elements);
}

/** 新建连线时解析走线方式：场景有线槽则自动线槽归置 */
export function resolveCadRoutePathMode(
  explicit: 'direct' | 'tray' | undefined,
  elements: CadElement[],
  fallback: 'direct' | 'tray',
): 'direct' | 'tray' {
  if (explicit) return explicit;
  if (sceneHasCableTray(elements)) return 'tray';
  return fallback;
}

function collectRouteSpecs(elements: CadElement[]): RouteSpec[] {
  const specs: RouteSpec[] = [];

  for (const el of elements) {
    if (el.type !== 'connection') continue;
    const conn = el as ConnectionEl;
    const from = elements.find((e) => e.id === conn.fromId) as DeviceEl | undefined;
    const to = elements.find((e) => e.id === conn.toId) as DeviceEl | undefined;
    if (!from || !to) continue;

    const { start, end } = getCadConnectionAnchors(from, to);
    const useTray = shouldRouteViaCadCableTray(conn.pathMode, elements);
    const tray = useTray ? findBestCadCableTrayForRoute(start, end, elements) : null;

    if (tray) {
      const seg = getCadTrayRunwaySegment(tray);
      const projStart = projectPointOntoSegment(start, seg.start, seg.end);
      const projEnd = projectPointOntoSegment(end, seg.start, seg.end);
      specs.push({
        connectionId: conn.id,
        start,
        end,
        pathMode: 'tray',
        trayId: tray.id,
        spanMin: Math.min(projStart.x, projEnd.x),
        spanMax: Math.max(projStart.x, projEnd.x),
        busAxis: 'horizontal',
        busCoord: seg.start.y,
      });
      continue;
    }

    const dx = Math.abs(end.x - start.x);
    const dy = Math.abs(end.y - start.y);
    const busAxis: 'horizontal' | 'vertical' = dx >= dy ? 'horizontal' : 'vertical';
    specs.push({
      connectionId: conn.id,
      start,
      end,
      pathMode: 'direct',
      trayId: null,
      spanMin: busAxis === 'horizontal' ? Math.min(start.x, end.x) : Math.min(start.y, end.y),
      spanMax: busAxis === 'horizontal' ? Math.max(start.x, end.x) : Math.max(start.y, end.y),
      busAxis,
      busCoord: busAxis === 'horizontal' ? (start.y + end.y) / 2 : (start.x + end.x) / 2,
    });
  }

  return specs;
}

/** 为场景中全部连线规划路径（含分层，避免重叠） */
export function buildAllCadConnectionPaths(elements: CadElement[]): Map<string, CadPoint[]> {
  const specs = collectRouteSpecs(elements);
  const paths = new Map<string, CadPoint[]>();

  const trayGroups = new Map<string, RouteSpec[]>();
  const directGroups = new Map<string, RouteSpec[]>();

  for (const spec of specs) {
    if (spec.trayId) {
      const key = spec.trayId;
      if (!trayGroups.has(key)) trayGroups.set(key, []);
      trayGroups.get(key)!.push(spec);
    } else {
      const key = `${spec.busAxis}:${Math.round(spec.busCoord / 48)}`;
      if (!directGroups.has(key)) directGroups.set(key, []);
      directGroups.get(key)!.push(spec);
    }
  }

  const laneInfo = new Map<string, { lane: number; laneCount: number }>();
  for (const group of trayGroups.values()) {
    for (const [id, info] of assignLanesBySpan(group)) {
      laneInfo.set(id, info);
    }
  }
  for (const group of directGroups.values()) {
    for (const [id, info] of assignLanesBySpan(group)) {
      laneInfo.set(id, info);
    }
  }

  for (const spec of specs) {
    const info = laneInfo.get(spec.connectionId) ?? { lane: 0, laneCount: 1 };

    if (spec.trayId) {
      const tray = elements.find((e) => e.id === spec.trayId) as DeviceEl | undefined;
      if (tray) {
        paths.set(
          spec.connectionId,
          buildTrayRoutedPath(spec.start, spec.end, tray, info.lane, info.laneCount),
        );
        continue;
      }
    }

    paths.set(
      spec.connectionId,
      buildDirectRoutedPath(spec.start, spec.end, info.lane, info.laneCount, spec.busAxis),
    );
  }

  return paths;
}

/** 单条连线路径（参与全局分层规划） */
export function buildCadConnectionPathForConnection(
  connection: Pick<ConnectionEl, 'id' | 'fromId' | 'toId' | 'pathMode'>,
  elements: CadElement[],
): CadPoint[] {
  const hit = buildAllCadConnectionPaths(elements).get(connection.id);
  if (hit) return hit;

  const from = elements.find((e) => e.id === connection.fromId) as DeviceEl | undefined;
  const to = elements.find((e) => e.id === connection.toId) as DeviceEl | undefined;
  if (!from || !to) return [];
  const { start, end } = getCadConnectionAnchors(from, to);
  return buildCadConnectionPathPoints(start, end, elements, connection.pathMode);
}

/** 2D 线槽归置：升 → 沿线槽走线面 → 降（单条，不含分层；请优先用 buildAllCadConnectionPaths） */
export function buildCadConnectionPathPoints(
  start: CadPoint,
  end: CadPoint,
  elements: CadElement[],
  pathMode: 'direct' | 'tray' = 'direct',
): CadPoint[] {
  if (!shouldRouteViaCadCableTray(pathMode, elements)) {
    const dx = Math.abs(end.x - start.x);
    const dy = Math.abs(end.y - start.y);
    if (dx >= dy) {
      const busY = (start.y + end.y) / 2;
      return dedupePathPoints([start, { x: start.x, y: busY }, { x: end.x, y: busY }, end]);
    }
    const busX = (start.x + end.x) / 2;
    return dedupePathPoints([start, { x: busX, y: start.y }, { x: busX, y: end.y }, end]);
  }

  const tray = findBestCadCableTrayForRoute(start, end, elements);
  if (!tray) {
    return buildCadConnectionPathPoints(start, end, elements, 'direct');
  }

  return buildTrayRoutedPath(start, end, tray, 0, 1);
}

export function getTrayRoutingHint(elements: CadElement[]): string {
  if (!sceneHasCableTray(elements)) {
    return '未放置线槽图例，连线将分层直角走线';
  }
  return '已检测到线槽图例，连线将自动沿桥架分层归置';
}

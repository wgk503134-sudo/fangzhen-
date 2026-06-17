import type { CadElement } from '@/stores/cad';

export interface CadHitPoint {
  x: number;
  y: number;
}

export function distancePointToSegment(p: CadHitPoint, a: CadHitPoint, b: CadHitPoint): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const px = a.x + t * dx;
  const py = a.y + t * dy;
  return Math.hypot(p.x - px, p.y - py);
}

export function distancePointToPolyline(p: CadHitPoint, points: CadHitPoint[]): number {
  if (points.length < 2) return Infinity;
  let min = Infinity;
  for (let i = 1; i < points.length; i++) {
    min = Math.min(min, distancePointToSegment(p, points[i - 1]!, points[i]!));
  }
  return min;
}

export function hitTestLineSegment(
  p: CadHitPoint,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  tolerance = 6,
): boolean {
  if (Math.hypot(x2 - x1, y2 - y1) < 1e-6) return false;
  return distancePointToSegment(p, { x: x1, y: y1 }, { x: x2, y: y2 }) < tolerance;
}

const WIRE_PICK_TOLERANCE = 12;

/** 优先拾取连线路径（设备间连线、手绘直线），避免被设备图例遮挡 */
export function pickWireAtPoint(
  point: CadHitPoint,
  elements: CadElement[],
  connectionPaths: Map<string, CadHitPoint[]>,
  isVisible: (layerId: string) => boolean,
): CadElement | null {
  let best: { el: CadElement; dist: number } | null = null;

  for (const el of elements) {
    if (!isVisible(el.layerId)) continue;

    if (el.type === 'connection') {
      const path = connectionPaths.get(el.id);
      if (!path || path.length < 2) continue;
      const dist = distancePointToPolyline(point, path);
      if (dist < WIRE_PICK_TOLERANCE && (!best || dist < best.dist)) {
        best = { el, dist };
      }
      continue;
    }

    if (el.type === 'line') {
      const dist = distancePointToSegment(point, { x: el.x1, y: el.y1 }, { x: el.x2, y: el.y2 });
      if (dist < WIRE_PICK_TOLERANCE && (!best || dist < best.dist)) {
        best = { el, dist };
      }
    }
  }

  return best?.el ?? null;
}

export { WIRE_PICK_TOLERANCE };

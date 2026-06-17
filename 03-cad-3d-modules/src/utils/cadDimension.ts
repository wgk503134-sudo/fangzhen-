/** CAD 尺寸标注几何（工程制图风格：延伸线 + 箭头 + 文字） */

const PX_TO_MM = 0.5;

export function pixelsToMm(px: number): number {
  return Math.round(px * PX_TO_MM * 10) / 10;
}

export function formatDimensionText(x1: number, y1: number, x2: number, y2: number): string {
  const px = Math.round(Math.hypot(x2 - x1, y2 - y1));
  return `${pixelsToMm(px)} mm`;
}

function arrowHead(x: number, y: number, angle: number, size = 6): string {
  const a1 = angle + Math.PI * 0.85;
  const a2 = angle - Math.PI * 0.85;
  const x1 = x + size * Math.cos(a1);
  const y1 = y + size * Math.sin(a1);
  const x2 = x + size * Math.cos(a2);
  const y2 = y + size * Math.sin(a2);
  return `<polygon points="${x},${y} ${x1},${y1} ${x2},${y2}" fill="#ffa726"/>`;
}

/** 生成尺寸标注 SVG（绝对坐标） */
export function dimensionSvg(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  text: string,
): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const offset = 12;
  const ax1 = x1 + nx * offset;
  const ay1 = y1 + ny * offset;
  const ax2 = x2 + nx * offset;
  const ay2 = y2 + ny * offset;
  const angle = Math.atan2(ay2 - ay1, ax2 - ax1);
  const mx = (ax1 + ax2) / 2;
  const my = (ay1 + ay2) / 2;
  const ext = 4;

  return `
    <line x1="${x1}" y1="${y1}" x2="${x1 + nx * ext}" y2="${y1 + ny * ext}" stroke="#ffa726" stroke-width="0.8"/>
    <line x1="${x2}" y1="${y2}" x2="${x2 + nx * ext}" y2="${y2 + ny * ext}" stroke="#ffa726" stroke-width="0.8"/>
    <line x1="${ax1}" y1="${ay1}" x2="${ax2}" y2="${ay2}" stroke="#ffa726" stroke-width="1.2"/>
    ${arrowHead(ax1, ay1, angle + Math.PI)}
    ${arrowHead(ax2, ay2, angle)}
    <text x="${mx}" y="${my - 6}" fill="#ffa726" font-size="11" text-anchor="middle">${text}</text>`;
}

export { PX_TO_MM };

import type { LegendStyle } from '@/data/cadDevices';
import { localSymbolPortHotspots } from '@/data/cadLocalSymbolLibrary';

/** 工程图例 SVG 片段（相对 48×48 图例区，原点左上） */
export function legendInnerSvg(
  style: LegendStyle,
  deviceType?: string,
): string {
  switch (style) {
    case 'camera':
    case 'parking':
      return `
        <circle cx="24" cy="24" r="18" fill="none" stroke="#4fc3f7" stroke-width="2"/>
        <path d="M 12 24 A 12 12 0 0 1 36 24" fill="none" stroke="#4fc3f7" stroke-width="1.5"/>
        <circle cx="24" cy="24" r="4" fill="#4fc3f7"/>`;
    case 'recorder':
      return `
        <rect x="6" y="10" width="36" height="28" fill="none" stroke="#7986cb" stroke-width="2"/>
        <line x1="10" y1="18" x2="38" y2="18" stroke="#7986cb" stroke-width="1"/>
        <line x1="10" y1="24" x2="38" y2="24" stroke="#7986cb" stroke-width="1"/>
        <line x1="10" y1="30" x2="38" y2="30" stroke="#7986cb" stroke-width="1"/>`;
    case 'access':
      return `
        <path d="M 14 8 L 14 40 L 34 40 L 34 8 Z" fill="none" stroke="#a1887f" stroke-width="2"/>
        <circle cx="30" cy="24" r="2" fill="#a1887f"/>`;
    case 'reader':
      return `
        <rect x="10" y="12" width="28" height="24" rx="3" fill="none" stroke="#a1887f" stroke-width="2"/>
        <rect x="14" y="16" width="20" height="10" fill="none" stroke="#ffe082" stroke-width="1"/>
        <line x1="14" y1="32" x2="34" y2="32" stroke="#a1887f" stroke-width="1"/>`;
    case 'intercom':
      return `
        <rect x="12" y="8" width="24" height="32" rx="4" fill="none" stroke="#80cbc4" stroke-width="2"/>
        <circle cx="24" cy="20" r="6" fill="none" stroke="#80cbc4" stroke-width="1.5"/>
        <rect x="16" y="30" width="16" height="6" rx="2" fill="none" stroke="#80cbc4" stroke-width="1"/>`;
    case 'alarm':
      return `
        <polygon points="24,6 42,38 6,38" fill="none" stroke="#ef5350" stroke-width="2"/>
        <text x="24" y="32" fill="#ef5350" font-size="12" text-anchor="middle">!</text>`;
    case 'detector':
      return `
        <path d="M 8 28 L 24 10 L 40 28 Z" fill="none" stroke="#ce93d8" stroke-width="2"/>
        <circle cx="24" cy="26" r="4" fill="none" stroke="#ce93d8" stroke-width="1.5"/>
        <line x1="24" y1="6" x2="24" y2="2" stroke="#ce93d8" stroke-width="1.5"/>`;
    case 'siren':
      return `
        <circle cx="24" cy="26" r="14" fill="none" stroke="#ef5350" stroke-width="2"/>
        <path d="M 16 26 Q 24 14 32 26" fill="none" stroke="#ffeb3b" stroke-width="2"/>
        <line x1="24" y1="12" x2="24" y2="6" stroke="#ef5350" stroke-width="2"/>`;
    case 'barrier':
      return `
        <rect x="6" y="32" width="8" height="12" fill="none" stroke="#aed581" stroke-width="2"/>
        <rect x="34" y="32" width="8" height="12" fill="none" stroke="#aed581" stroke-width="2"/>
        <line x1="10" y1="32" x2="38" y2="14" stroke="#aed581" stroke-width="3"/>
        <line x1="10" y1="32" x2="10" y2="14" stroke="#aed581" stroke-width="1" stroke-dasharray="3 2"/>`;
    case 'switch':
      return `
        <polygon points="24,6 42,24 24,42 6,24" fill="none" stroke="#42a5f5" stroke-width="2"/>
        <circle cx="24" cy="24" r="3" fill="#42a5f5"/>`;
    case 'power':
      return `
        <rect x="8" y="10" width="32" height="28" rx="3" fill="none" stroke="#b39ddb" stroke-width="2"/>
        <circle cx="18" cy="22" r="3" fill="#66bb6a"/>
        <circle cx="30" cy="22" r="3" fill="#ef5350"/>
        <line x1="12" y1="32" x2="36" y2="32" stroke="#b39ddb" stroke-width="1"/>`;
    case 'tray':
      return `
        <rect x="4" y="14" width="40" height="20" rx="2" fill="none" stroke="#8d6e63" stroke-width="2"/>
        <line x1="8" y1="24" x2="40" y2="24" stroke="#8d6e63" stroke-width="1" stroke-dasharray="4 2"/>`;
    case 'light':
    default:
      if (deviceType === 'CABLE_TRAY') {
        return legendInnerSvg('tray');
      }
      return `
        <circle cx="24" cy="24" r="14" fill="none" stroke="#ffca28" stroke-width="2"/>
        ${Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          const x1 = 24 + 18 * Math.cos(a);
          const y1 = 24 + 18 * Math.sin(a);
          const x2 = 24 + 22 * Math.cos(a);
          const y2 = 24 + 22 * Math.sin(a);
          return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#ffca28" stroke-width="1.5"/>`;
        }).join('')}`;
  }
}

/** 设备连线端子热点（相对 48×48 图例区） */
export interface DevicePortHotspot {
  portType: string;
  label: string;
  cx: number;
  cy: number;
}

export function devicePortHotspots(deviceType: string, symbolType?: string): DevicePortHotspot[] {
  if (symbolType) {
    const fromSymbol = localSymbolPortHotspots(symbolType, deviceType);
    if (fromSymbol.length) return fromSymbol;
  }
  const map: Record<string, DevicePortHotspot[]> = {
    IPC: [
      { portType: 'eth', label: 'RJ45', cx: 44, cy: 24 },
      { portType: 'power', label: '12V', cx: 24, cy: 44 },
    ],
    NVR: [
      { portType: 'eth', label: 'RJ45', cx: 44, cy: 24 },
      { portType: 'power', label: '电源', cx: 4, cy: 24 },
    ],
    ACCESS: [
      { portType: 'eth', label: 'RJ45', cx: 44, cy: 12 },
      { portType: 'control', label: '继电器', cx: 44, cy: 36 },
    ],
    READER: [{ portType: 'control', label: '韦根', cx: 44, cy: 24 }],
    INTERCOM: [{ portType: 'eth', label: 'RJ45', cx: 44, cy: 24 }],
    ALARM: [
      { portType: 'control', label: '防区', cx: 44, cy: 20 },
      { portType: 'eth', label: 'RJ45', cx: 44, cy: 36 },
    ],
    IR: [{ portType: 'alarm', label: '报警', cx: 44, cy: 24 }],
    SIREN: [{ portType: 'power', label: '电源', cx: 24, cy: 44 }],
    BARRIER: [{ portType: 'control', label: '控制', cx: 44, cy: 24 }],
    LPR: [
      { portType: 'eth', label: 'RJ45', cx: 44, cy: 24 },
      { portType: 'power', label: '12V', cx: 24, cy: 44 },
    ],
    SWITCH: [
      { portType: 'lan', label: 'LAN', cx: 44, cy: 18 },
      { portType: 'lan', label: 'LAN', cx: 44, cy: 30 },
    ],
    POWER: [
      { portType: 'power_in', label: '输入', cx: 4, cy: 24 },
      { portType: 'power_out', label: '12V', cx: 44, cy: 24 },
    ],
    LIGHT: [{ portType: 'power', label: '电源', cx: 24, cy: 44 }],
    ELOCK: [
    { portType: 'control', label: '控制端', cx: 44, cy: 20 },
    { portType: 'power', label: '电源', cx: 44, cy: 36 },
  ],
  EXIT: [
    { portType: 'control', label: 'DI', cx: 44, cy: 24 },
  ],
  IO_MOD: [
    { portType: 'control', label: 'DI', cx: 4, cy: 20 },
    { portType: 'control', label: 'DO', cx: 44, cy: 20 },
  ],
  CABLE_TRAY: [{ portType: 'control', label: '走线', cx: 24, cy: 4 }],
  };
  return map[deviceType] ?? [{ portType: 'eth', label: '端口', cx: 44, cy: 24 }];
}

/**
 * 生成设备库离线 SVG 实物图 — node scripts/generate-device-photos.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, '../public/images/devices');
fs.mkdirSync(outDir, { recursive: true });

const devices = [
  { file: 'ipc-dome.svg', title: '半球摄像机', bg: '#37474f', accent: '#4fc3f7' },
  { file: 'ipc-bullet.svg', title: '枪机', bg: '#455a64', accent: '#81d4fa' },
  { file: 'nvr.svg', title: 'NVR', bg: '#263238', accent: '#90caf9' },
  { file: 'access-controller.svg', title: '门禁主机', bg: '#4e342e', accent: '#ffab91' },
  { file: 'card-reader.svg', title: '读卡器', bg: '#5d4037', accent: '#ffe082' },
  { file: 'intercom-outdoor.svg', title: '门口机', bg: '#455a64', accent: '#80cbc4' },
  { file: 'intercom-indoor.svg', title: '室内机', bg: '#546e7a', accent: '#b2dfdb' },
  { file: 'alarm-host.svg', title: '报警主机', bg: '#b71c1c', accent: '#ffcdd2' },
  { file: 'ir-detector.svg', title: '红外探测器', bg: '#6a1b9a', accent: '#ce93d8' },
  { file: 'siren.svg', title: '声光报警', bg: '#c62828', accent: '#ffeb3b' },
  { file: 'barrier.svg', title: '道闸', bg: '#33691e', accent: '#aed581' },
  { file: 'lpr-camera.svg', title: '车牌识别', bg: '#1565c0', accent: '#64b5f6' },
  { file: 'switch-poe.svg', title: 'PoE交换机', bg: '#0d47a1', accent: '#4fc3f7' },
  { file: 'power-box.svg', title: '弱电箱', bg: '#4527a0', accent: '#b39ddb' },
  { file: 'light.svg', title: '补光灯', bg: '#f57f17', accent: '#fff59d' },
  { file: 'cable-tray.svg', title: '线槽', bg: '#5d4037', accent: '#bcaaa4' },
];

function svgBody(title, bg, accent) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
  <rect width="120" height="120" rx="8" fill="${bg}"/>
  <rect x="8" y="8" width="104" height="104" rx="6" fill="none" stroke="${accent}" stroke-width="2" opacity="0.5"/>
  <circle cx="60" cy="48" r="22" fill="none" stroke="${accent}" stroke-width="3"/>
  <rect x="28" y="78" width="64" height="18" rx="4" fill="${accent}" opacity="0.35"/>
  <text x="60" y="52" fill="#fff" font-size="11" font-family="system-ui,sans-serif" text-anchor="middle">${title}</text>
  <text x="60" y="108" fill="${accent}" font-size="9" font-family="system-ui,sans-serif" text-anchor="middle">安防设备</text>
</svg>`;
}

for (const d of devices) {
  const p = path.join(outDir, d.file);
  fs.writeFileSync(p, svgBody(d.title, d.bg, d.accent));
  console.log('wrote', d.file);
}
console.log('Done -> public/images/devices/');

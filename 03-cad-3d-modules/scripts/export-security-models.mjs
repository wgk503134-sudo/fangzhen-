/**
 * 生成安防内置 GLB（gltf-transform，Node 环境可运行）
 * 运行：node scripts/export-security-models.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Document, NodeIO } from '@gltf-transform/core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, '../public/models/security');

function hexToRgba(hex) {
  const r = ((hex >> 16) & 255) / 255;
  const g = ((hex >> 8) & 255) / 255;
  const b = (hex & 255) / 255;
  return [r, g, b, 1];
}

function addBox(doc, parent, name, size, pos, colorHex) {
  const [sx, sy, sz] = size;
  const [px, py, pz] = pos;
  const hx = sx / 2;
  const hy = sy / 2;
  const hz = sz / 2;

  const positions = new Float32Array([
    -hx, -hy, hz, hx, -hy, hz, hx, hy, hz, -hx, hy, hz,
    -hx, -hy, -hz, -hx, hy, -hz, hx, hy, -hz, hx, -hy, -hz,
    -hx, hy, -hz, -hx, hy, hz, hx, hy, hz, hx, hy, -hz,
    -hx, -hy, -hz, hx, -hy, -hz, hx, -hy, hz, -hx, -hy, hz,
    hx, -hy, -hz, hx, hy, -hz, hx, hy, hz, hx, -hy, hz,
    -hx, -hy, -hz, -hx, -hy, hz, -hx, hy, hz, -hx, hy, -hz,
  ].map((v, i) => {
    if (i % 3 === 0) return v + px;
    if (i % 3 === 1) return v + py;
    return v + pz;
  }));

  const indices = new Uint16Array([
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
    8, 9, 10, 8, 10, 11,
    12, 13, 14, 12, 14, 15,
    16, 17, 18, 16, 18, 19,
    20, 21, 22, 20, 22, 23,
  ]);

  const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
  const posAcc = doc.createAccessor(`${name}-pos`).setType('VEC3').setArray(positions).setBuffer(buffer);
  const idxAcc = doc.createAccessor(`${name}-idx`).setType('SCALAR').setArray(indices).setBuffer(buffer);
  const mat = doc.createMaterial(`${name}-mat`).setBaseColorFactor(hexToRgba(colorHex)).setMetallicFactor(0.35).setRoughnessFactor(0.55);
  const prim = doc.createPrimitive().setAttribute('POSITION', posAcc).setIndices(idxAcc).setMaterial(mat);
  const mesh = doc.createMesh(name).addPrimitive(prim);
  const node = doc.createNode(name).setMesh(mesh);
  parent.addChild(node);
}

function addCylinderApprox(doc, parent, name, radius, height, pos, colorHex, segments = 12) {
  const verts = [];
  const indices = [];
  const half = height / 2;
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const x0 = Math.cos(a0) * radius + pos[0];
    const z0 = Math.sin(a0) * radius + pos[2];
    const x1 = Math.cos(a1) * radius + pos[0];
    const z1 = Math.sin(a1) * radius + pos[2];
    const base = verts.length / 3;
    verts.push(x0, pos[1] - half, z0, x1, pos[1] - half, z1, x0, pos[1] + half, z0, x1, pos[1] + half, z1);
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
  const posAcc = doc.createAccessor(`${name}-pos`).setType('VEC3').setArray(new Float32Array(verts)).setBuffer(buffer);
  const idxAcc = doc.createAccessor(`${name}-idx`).setType('SCALAR').setArray(new Uint16Array(indices)).setBuffer(buffer);
  const mat = doc.createMaterial(`${name}-mat`).setBaseColorFactor(hexToRgba(colorHex));
  const prim = doc.createPrimitive().setAttribute('POSITION', posAcc).setIndices(idxAcc).setMaterial(mat);
  parent.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
}

function buildModel(name, parts) {
  const doc = new Document();
  doc.createBuffer();
  const scene = doc.createScene(name);
  doc.getRoot().setDefaultScene(scene);
  for (const part of parts) {
    if (part.type === 'box') addBox(doc, scene, part.name, part.size, part.pos, part.color);
    else addCylinderApprox(doc, scene, part.name, part.radius, part.height, part.pos, part.color);
  }
  return doc;
}

const MODELS = {
  'camera-fixed.glb': () =>
    buildModel('CameraFixed', [
      { type: 'box', name: 'body', size: [0.55, 0.35, 0.9], pos: [0, 0.55, 0], color: 0xeceff1 },
      { type: 'box', name: 'mount', size: [0.4, 0.12, 0.04], pos: [0, 0.45, -0.46], color: 0x263238 },
    ]),
  'camera-ptz.glb': () =>
    buildModel('CameraPtz', [
      { type: 'box', name: 'base', size: [0.7, 0.12, 0.7], pos: [0, 0.06, 0], color: 0x455a64 },
      { type: 'box', name: 'dome', size: [0.64, 0.32, 0.64], pos: [0, 0.35, 0], color: 0x90a4ae },
    ]),
  'access-controller.glb': () =>
    buildModel('AccessController', [
      { type: 'box', name: 'panel', size: [0.5, 1.1, 0.12], pos: [0, 0.55, 0], color: 0x263238 },
      { type: 'box', name: 'screen', size: [0.38, 0.22, 0.02], pos: [0, 0.75, 0.07], color: 0x1a237e },
    ]),
  'visitor-intercom.glb': () =>
    buildModel('VisitorIntercom', [
      { type: 'box', name: 'panel', size: [0.42, 0.75, 0.1], pos: [0, 0.38, 0], color: 0x455a64 },
      { type: 'box', name: 'button', size: [0.16, 0.16, 0.03], pos: [0, 0.15, 0.06], color: 0xf44336 },
    ]),
  'security-bench.glb': () =>
    buildModel('SecurityBench', [
      { type: 'box', name: 'top', size: [2.2, 0.08, 1.1], pos: [0, 0.85, 0], color: 0x546e7a },
      { type: 'box', name: 'leg1', size: [0.08, 0.85, 0.08], pos: [-0.95, 0.42, -0.45], color: 0x78909c },
      { type: 'box', name: 'leg2', size: [0.08, 0.85, 0.08], pos: [0.95, 0.42, -0.45], color: 0x78909c },
      { type: 'box', name: 'leg3', size: [0.08, 0.85, 0.08], pos: [-0.95, 0.42, 0.45], color: 0x78909c },
      { type: 'box', name: 'leg4', size: [0.08, 0.85, 0.08], pos: [0.95, 0.42, 0.45], color: 0x78909c },
    ]),
  'cable-tray.glb': () =>
    buildModel('CableTray', [
      { type: 'box', name: 'tray', size: [3, 0.08, 0.55], pos: [0, 0.04, 0], color: 0x8d6e63 },
      { type: 'box', name: 'rail1', size: [3, 0.12, 0.04], pos: [0, 0.08, 0.26], color: 0x8d6e63 },
      { type: 'box', name: 'rail2', size: [3, 0.12, 0.04], pos: [0, 0.08, -0.26], color: 0x8d6e63 },
    ]),
  'weak-current-box.glb': () =>
    buildModel('WeakCurrentBox', [
      { type: 'box', name: 'box', size: [0.55, 0.75, 0.35], pos: [0, 0.38, 0], color: 0x5e35b1 },
    ]),
  'network-switch.glb': () =>
    buildModel('NetworkSwitch', [
      { type: 'box', name: 'chassis', size: [1.1, 0.22, 0.75], pos: [0, 0.11, 0], color: 0x263238 },
    ]),
  'decoder.glb': () =>
    buildModel('Decoder', [
      { type: 'box', name: 'unit', size: [0.95, 0.28, 0.65], pos: [0, 0.14, 0], color: 0x37474f },
    ]),
};

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const io = new NodeIO();
  for (const [fileName, builder] of Object.entries(MODELS)) {
    const doc = builder();
    const bytes = await io.writeBinary(doc);
    const outPath = path.join(outDir, fileName);
    fs.writeFileSync(outPath, Buffer.from(bytes));
    console.log(`${fileName}: ${bytes.byteLength} bytes`);
  }
  console.log('Done -> public/models/security/');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

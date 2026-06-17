/**
 * 生成工具类演示 GLB（glTF 2.0，无 Draco，兼容平台 GLTFLoader）
 * 运行：node scripts/export-tool-samples.mjs
 */
import * as THREE from 'three';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

if (typeof globalThis.window === 'undefined') {
  globalThis.window = globalThis;
}
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class {
    _emit(buf, mime = 'application/octet-stream') {
      this.result =
        mime === 'dataurl'
          ? `data:${mime};base64,${Buffer.from(buf).toString('base64')}`
          : buf;
      this.onload?.({ target: this });
    }
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buf) => this._emit(buf));
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buf) => {
        const type = blob.type || 'application/octet-stream';
        this.result = `data:${type};base64,${Buffer.from(buf).toString('base64')}`;
        this.onload?.({ target: this });
      });
    }
  };
}

const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, '../public/models/samples');

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness: 0.35, roughness: 0.55, ...opts });
}

function addMesh(group, geo, material, pos, rot) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(pos.x, pos.y, pos.z);
  if (rot) m.rotation.copy(rot);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
}

function buildWrench() {
  const g = new THREE.Group();
  g.name = 'AdjustableWrench';
  const steel = mat(0xb0bec5, { metalness: 0.7, roughness: 0.35 });
  const grip = mat(0x37474f, { metalness: 0.2, roughness: 0.8 });
  addMesh(g, new THREE.BoxGeometry(0.08, 0.08, 0.55), grip, { x: 0, y: 0.04, z: -0.22 });
  addMesh(g, new THREE.BoxGeometry(0.22, 0.06, 0.14), steel, { x: 0, y: 0.04, z: 0.18 });
  addMesh(g, new THREE.BoxGeometry(0.08, 0.04, 0.1), steel, { x: 0.11, y: 0.04, z: 0.18 });
  addMesh(g, new THREE.BoxGeometry(0.08, 0.04, 0.1), steel, { x: -0.11, y: 0.04, z: 0.18 });
  addMesh(
    g,
    new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16),
    mat(0xff7043),
    { x: 0, y: 0.04, z: 0.05 },
    new THREE.Euler(Math.PI / 2, 0, 0),
  );
  return g;
}

function buildScrewdriver() {
  const g = new THREE.Group();
  g.name = 'Screwdriver';
  const handle = mat(0xffc107, { metalness: 0.15, roughness: 0.75 });
  const shaft = mat(0x90a4ae, { metalness: 0.85, roughness: 0.25 });
  addMesh(g, new THREE.CylinderGeometry(0.06, 0.07, 0.22, 16), handle, { x: 0, y: 0.11, z: 0 });
  addMesh(
    g,
    new THREE.CylinderGeometry(0.012, 0.012, 0.38, 8),
    shaft,
    { x: 0, y: 0.11, z: 0.28 },
    new THREE.Euler(Math.PI / 2, 0, 0),
  );
  addMesh(g, new THREE.BoxGeometry(0.05, 0.012, 0.012), shaft, { x: 0, y: 0.11, z: 0.48 });
  addMesh(g, new THREE.BoxGeometry(0.012, 0.05, 0.012), shaft, { x: 0, y: 0.11, z: 0.48 });
  return g;
}

async function exportGlb(group, fileName) {
  const scene = new THREE.Scene();
  scene.add(group);
  const exporter = new GLTFExporter();
  console.log(`exporting ${fileName}...`);
  const buffer = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`export timeout: ${fileName}`)), 15000);
    exporter.parse(
      scene,
      (result) => {
        clearTimeout(timer);
        if (result instanceof ArrayBuffer) resolve(result);
        else reject(new Error('expected binary GLB'));
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
      { binary: true, embedImages: false, onlyVisible: true },
    );
  });
  const outPath = path.join(outDir, fileName);
  fs.writeFileSync(outPath, Buffer.from(buffer));
  console.log(`${fileName}: ${buffer.byteLength} bytes`);
}

console.log('[export-tool-samples] start');

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  await exportGlb(buildWrench(), 'tool-wrench.glb');
  await exportGlb(buildScrewdriver(), 'tool-screwdriver.glb');
  console.log('Done -> public/models/samples/');
}

try {
  await main();
} catch (e) {
  console.error(e);
  process.exit(1);
}

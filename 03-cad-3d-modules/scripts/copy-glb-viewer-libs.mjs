/**
 * 复制 three.js / meshoptimizer 到 public/libs，供 glb-viewer.html 离线加载
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const publicLibs = path.join(root, 'public/libs');

const copies = [
  {
    from: path.join(root, 'node_modules/three/build/three.module.js'),
    to: path.join(publicLibs, 'three/build/three.module.js'),
  },
  {
    from: path.join(root, 'node_modules/three/examples/jsm'),
    to: path.join(publicLibs, 'three/examples/jsm'),
    dir: true,
  },
  {
    from: path.join(root, 'node_modules/meshoptimizer/meshopt_decoder.mjs'),
    to: path.join(publicLibs, 'meshoptimizer/meshopt_decoder.mjs'),
  },
];

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

for (const item of copies) {
  if (item.dir) {
    fs.cpSync(item.from, item.to, { recursive: true });
    console.log(`copied dir ${path.relative(root, item.from)}`);
  } else {
    if (!fs.existsSync(item.from)) {
      console.error('missing:', item.from);
      process.exit(1);
    }
    ensureDir(item.to);
    fs.copyFileSync(item.from, item.to);
    console.log(`copied ${path.relative(root, item.to)}`);
  }
}

console.log('Done -> public/libs/');

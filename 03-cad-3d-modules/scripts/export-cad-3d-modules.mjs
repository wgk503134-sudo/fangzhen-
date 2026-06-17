/**
 * 将 CAD + 3D 模块完整导出到 fangzhen- 仓库目录
 * 用法: node scripts/export-cad-3d-modules.mjs [目标目录]
 * 默认: ../fangzhen-export/03-cad-3d-modules
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const platformRoot = path.resolve(__dirname, '..');
const destRoot = path.resolve(
  process.argv[2] ?? path.join(platformRoot, '..', 'fangzhen-export', '03-cad-3d-modules'),
);

const SKIP_DIRS = new Set(['node_modules', 'dist', '.acceptance-out', 'scripts/.acceptance-out']);
const SKIP_FILES = new Set(['package-lock.json']);

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    const base = path.basename(src);
    if (SKIP_DIRS.has(base)) return;
    fs.mkdirSync(dest, { recursive: true });
    for (const name of fs.readdirSync(src)) {
      copyRecursive(path.join(src, name), path.join(dest, name));
    }
    return;
  }
  if (SKIP_FILES.has(path.basename(src))) return;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
}

function rmIfExists(dir) {
  if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
}

rmIfExists(destRoot);
fs.mkdirSync(destRoot, { recursive: true });

const copyItems = [
  'index.html',
  'package.json',
  'vite.config.ts',
  'tsconfig.json',
  'tsconfig.node.json',
  'env.d.ts',
  'public',
  'src',
  'scripts/generate-device-photos.mjs',
  'scripts/copy-glb-viewer-libs.mjs',
  'scripts/export-security-models.mjs',
  'scripts/export-tool-samples.mjs',
];

for (const item of copyItems) {
  const src = path.join(platformRoot, item);
  const dest = path.join(destRoot, item);
  if (!fs.existsSync(src)) {
    console.warn('skip missing:', item);
    continue;
  }
  copyRecursive(src, dest);
  console.log('copied', item);
}

const manifest = {
  exportedAt: new Date().toISOString(),
  source: 'things3deditor/platform',
  modules: {
    cad: {
      view: 'src/views/CadEditor.vue',
      route: '/cad-editor',
      components: 'src/components/cad/',
      store: 'src/stores/cad.ts',
      utils: [
        'src/utils/cadExport.ts',
        'src/utils/cadSvgBuilder.ts',
        'src/utils/cadCableTrayRouting.ts',
        'src/utils/cadConnectionDecor.ts',
        'src/utils/cadLegendSymbols.ts',
        'src/utils/cadLocalSymbolSvgContent.ts',
        'src/utils/cadDimension.ts',
        'src/utils/cadHitTest.ts',
        'src/utils/cadDrawingImport.ts',
      ],
      data: [
        'src/data/cadDevices.ts',
        'src/data/cadDevicePorts.ts',
        'src/data/cadConnectionRules.ts',
        'src/data/cadLocalSymbolLibrary.ts',
      ],
      publicAssets: [
        'public/images/devices/',
        'public/images/devices/cad_local_symbol_library/',
      ],
    },
    threeD: {
      view: 'src/views/ThreeDEditor.vue',
      trainingView: 'src/views/TrainingViewer.vue',
      routes: ['/three-editor', '/training/:uploadId'],
      components: 'src/components/three/',
      store: 'src/stores/threeDemo.ts',
      utils: [
        'src/utils/threeModelLoader.ts',
        'src/utils/threeProceduralModels.ts',
        'src/utils/threeSceneExporter.ts',
        'src/utils/threeModelSurface.ts',
        'src/utils/threeCableTrayRouting.ts',
        'src/utils/glbCompress.ts',
        'src/utils/gltfLoaderSetup.ts',
        'src/utils/customModelStorage.ts',
        'src/utils/sceneJsonImport.ts',
        'src/utils/sceneUploadStorage.ts',
        'src/utils/threeExport.ts',
        'src/utils/threePortRules.ts',
      ],
      data: ['src/data/threeModelManifest.ts', 'src/data/threeModels.ts', 'src/data/toolModels.ts'],
      publicAssets: ['public/models/', 'public/glb-viewer.html', 'public/libs/'],
    },
    shared: {
      stores: [
        'src/stores/connectionRules.ts',
        'src/stores/sceneToolRegistry.ts',
        'src/stores/demo.ts',
      ],
      data: ['src/data/sharedConnectionRules.ts', 'src/data/scoreItems.ts', 'src/data/platformMeta.ts', 'src/data/demoPresentation.ts'],
      utils: [
        'src/utils/sharedConnectionValidation.ts',
        'src/utils/sceneToolSync.ts',
        'src/utils/sceneObjectDeviceType.ts',
        'src/utils/reportExport.ts',
      ],
      adapters: ['src/adapters/threeEditorAdapter.ts'],
      styles: ['src/styles/global.scss'],
    },
  },
  npmScripts: {
    dev: 'vite',
    build: 'node scripts/generate-device-photos.mjs && node scripts/copy-glb-viewer-libs.mjs && vue-tsc --noEmit && vite build',
    'export:models': 'node scripts/export-security-models.mjs',
  },
};

fs.writeFileSync(path.join(destRoot, 'MODULE-MANIFEST.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log('\nDone ->', destRoot);

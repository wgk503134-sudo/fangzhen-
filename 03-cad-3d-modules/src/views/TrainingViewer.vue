<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { getUploadedScene, type UploadedSceneRecord } from '@/utils/sceneUploadStorage';

const route = useRoute();
const router = useRouter();
const canvasRef = ref<HTMLCanvasElement | null>(null);

const loading = ref(true);
const error = ref('');
const record = ref<UploadedSceneRecord | null>(null);
const loadTimeMs = ref(0);
const meshCount = ref(0);

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let controls: OrbitControls | null = null;
let animationId = 0;

function fitCamera(root: THREE.Object3D) {
  if (!camera || !controls) return;
  const box = new THREE.Box3().setFromObject(root);
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();
  box.getCenter(center);
  box.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z, 1);
  controls.target.copy(center);
  camera.position.copy(center).add(new THREE.Vector3(maxDim * 1.2, maxDim, maxDim * 1.4));
  controls.update();
}

async function initViewer(blob: Blob) {
  if (!canvasRef.value) return;
  const start = performance.now();
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a1018);
  camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(6, 5, 8);

  renderer = new THREE.WebGLRenderer({ canvas: canvasRef.value, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight - 52);
  renderer.outputEncoding = THREE.sRGBEncoding;

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const dir = new THREE.DirectionalLight(0xffffff, 0.85);
  dir.position.set(5, 10, 7);
  scene.add(dir);
  scene.add(new THREE.GridHelper(20, 20, 0x243447, 0x182230));

  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.8, 0);
  controls.update();

  const loader = new GLTFLoader();
  await MeshoptDecoder.ready;
  loader.setMeshoptDecoder(MeshoptDecoder);

  const url = URL.createObjectURL(blob);
  try {
    const gltf = await loader.loadAsync(url);
    scene.add(gltf.scene);
    fitCamera(gltf.scene);
    let count = 0;
    gltf.scene.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) count++;
    });
    meshCount.value = count;
    loadTimeMs.value = Math.round(performance.now() - start);
  } finally {
    URL.revokeObjectURL(url);
  }

  const animate = () => {
    controls?.update();
    if (renderer && scene && camera) renderer.render(scene, camera);
    animationId = requestAnimationFrame(animate);
  };
  animate();
}

function onResize() {
  if (!renderer || !camera) return;
  const h = window.innerHeight - 52;
  renderer.setSize(window.innerWidth, h);
  camera.aspect = window.innerWidth / h;
  camera.updateProjectionMatrix();
}

onMounted(async () => {
  const id = route.params.uploadId as string;
  if (!id) {
    error.value = '缺少实训场景 ID';
    loading.value = false;
    return;
  }
  try {
    const data = await getUploadedScene(id);
    if (!data) {
      error.value = '未找到已上传的实训场景，请先在 3D 编辑器完成「上传验证」';
      loading.value = false;
      return;
    }
    record.value = data;
    await initViewer(data.glbBlob);
  } catch (e) {
    error.value = e instanceof Error ? e.message : '实训场景加载失败';
  } finally {
    loading.value = false;
  }
  window.addEventListener('resize', onResize);
});

onUnmounted(() => {
  cancelAnimationFrame(animationId);
  window.removeEventListener('resize', onResize);
  renderer?.dispose();
});
</script>

<template>
  <div class="training-viewer">
    <header class="bar">
      <div class="bar-left">
        <strong>实训场景</strong>
        <span v-if="record" class="meta">
          {{ record.fileName }} · {{ record.objectCount }} 对象 · 完整性 {{ record.completenessPercent }}%
        </span>
      </div>
      <div class="bar-right">
        <span v-if="loadTimeMs" class="load">GLB 加载 {{ loadTimeMs }}ms · {{ meshCount }} 网格</span>
        <el-button size="small" @click="router.push('/three-editor')">返回 3D 编辑器</el-button>
      </div>
    </header>

    <div v-if="loading" class="state">正在加载实训场景…</div>
    <div v-else-if="error" class="state error">{{ error }}</div>
    <canvas v-show="!loading && !error" ref="canvasRef" class="canvas" />
  </div>
</template>

<style scoped lang="scss">
.training-viewer {
  width: 100vw;
  height: 100vh;
  background: #0a1018;
  color: #e8f4ff;
  display: flex;
  flex-direction: column;
}

.bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  background: #121c28;
  border-bottom: 1px solid #243447;
  flex-shrink: 0;
}

.bar-left {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.meta {
  font-size: 12px;
  color: #8ba3c7;
}

.bar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.load {
  font-size: 12px;
  color: #4fc3f7;
}

.canvas {
  flex: 1;
  width: 100%;
  display: block;
}

.state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #8ba3c7;

  &.error {
    color: #ef5350;
  }
}
</style>

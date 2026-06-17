<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch } from 'vue';
import { ElMessageBox } from 'element-plus';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import ThreeEditorToolbar from '@/components/three/ThreeEditorToolbar.vue';
import type { TransformMode } from '@/components/three/ThreeEditorToolbar.vue';
import { useThreeDemoStore, type SceneObject, type SceneConnection } from '@/stores/threeDemo';
import { findManifest } from '@/data/threeModelManifest';
import { loadModelGroup, loadGlbFromUrl, buildProceduralCustomImport } from '@/utils/threeModelLoader';
import { createPortMarker, CABLE_COLORS, buildProceduralModel } from '@/utils/threeProceduralModels';
import { getPortWorldPosition } from '@/utils/threePortRules';
import { buildConnectionPathPoints } from '@/utils/threeCableTrayRouting';
import { resolveSceneObjectAnchor } from '@/utils/threeModelSurface';
import { isSceneToolObject } from '@/data/toolModels';

export type { TransformMode };

const three = useThreeDemoStore();
const containerRef = ref<HTMLDivElement | null>(null);

let renderer: THREE.WebGLRenderer | null = null;
let labelRenderer: CSS2DRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let orbit: OrbitControls | null = null;
let transformCtrl: TransformControls | null = null;
let animationId = 0;
let raycaster = new THREE.Raycaster();
let pointer = new THREE.Vector2();

const meshMap = new Map<string, THREE.Group>();
const lineMap = new Map<string, THREE.Line>();
const selectionHelperMap = new Map<string, THREE.BoxHelper>();
const loadingSet = new Set<string>();
/** 场景代次：清空场景后递增，丢弃过期的异步加载结果 */
let sceneGeneration = 0;

const transformMode = ref<TransformMode>('translate');
const showPorts = ref(true);
const showLabels = ref(true);

let pointerDownX = 0;
let pointerDownY = 0;

const DEFAULT_CAMERA = { pos: new THREE.Vector3(6, 5, 8), target: new THREE.Vector3(0, 0.8, 0) };

function focusCameraOnGroup(group: THREE.Group) {
  if (!camera || !orbit) return;
  const box = new THREE.Box3().setFromObject(group);
  if (box.isEmpty()) return;
  const center = new THREE.Vector3();
  box.getCenter(center);
  const size = new THREE.Vector3();
  box.getSize(size);
  const radius = Math.max(size.length() * 0.45, 1.2);
  const offset = new THREE.Vector3(1, 0.55, 1).normalize().multiplyScalar(radius * 2.5);
  camera.position.copy(center).add(offset);
  orbit.target.copy(center);
  orbit.update();
}

function createLabel(text: string): CSS2DObject {
  const div = document.createElement('div');
  div.className = 'three-obj-label';
  div.textContent = text;
  return new CSS2DObject(div);
}

function disposeObjectGroup(group: THREE.Object3D) {
  group.traverse((child) => {
    if (child instanceof CSS2DObject) {
      child.element.remove();
    }
    if (child instanceof THREE.Mesh) {
      child.geometry?.dispose();
      const mat = child.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    }
  });
}

function purgeLabelDom() {
  labelRenderer?.domElement.replaceChildren();
}

function removeMeshFromScene(id: string, group: THREE.Group) {
  disposeObjectGroup(group);
  scene?.remove(group);
  meshMap.delete(id);
}

function flushSceneVisuals() {
  loadingSet.clear();
  meshMap.forEach((group, id) => removeMeshFromScene(id, group));
  meshMap.clear();
  lineMap.forEach((line, id) => {
    line.geometry.dispose();
    (line.material as THREE.Material).dispose();
    scene?.remove(line);
    lineMap.delete(id);
  });
  transformCtrl?.detach();
  updateSelectionVisual();
  purgeLabelDom();
}

function isObjectStillInScene(objectId: string, generation: number) {
  return (
    generation === sceneGeneration &&
    three.sceneObjects.some((o) => o.id === objectId)
  );
}

function applyTransform(group: THREE.Group, obj: SceneObject) {
  group.position.set(obj.position.x, obj.position.y, obj.position.z);
  group.rotation.set(obj.rotation.x, obj.rotation.y, obj.rotation.z);
  group.scale.set(obj.scale.x, obj.scale.y, obj.scale.z);
}

function updatePortMarkers(group: THREE.Group, obj: SceneObject, selected: boolean) {
  group.children.filter((c) => c.userData.isPortMarker).forEach((c) => group.remove(c));
  if (!showPorts.value) return;
  if (isSceneToolObject(obj)) return;
  obj.ports.forEach((port) => {
    if (!selected && !port.primary) return;
    const marker = createPortMarker(selected ? 0x4fc3f7 : 0xffa726);
    marker.position.set(port.position.x, port.position.y, port.position.z);
    marker.userData.isPortMarker = true;
    marker.userData.portId = port.id;
    marker.userData.portLabel = port.label;
    group.add(marker);
  });
}

async function ensureModel(obj: SceneObject) {
  if (meshMap.has(obj.id) || loadingSet.has(obj.id)) return;
  const generation = sceneGeneration;
  loadingSet.add(obj.id);
  const manifest = findManifest(obj.manifestId);
  const fallback = manifest?.fallbackType ?? 'procedural-camera-fixed';
  const assetUrl = manifest?.assetUrl ?? '';
  let group: THREE.Group;
  let source: 'glb' | 'procedural';
  try {
    if (obj.isCustom && obj.customAssetUrl) {
      ({ group, source } = await loadGlbFromUrl(obj.customAssetUrl));
    } else if (obj.isCustom) {
      group = buildProceduralCustomImport();
      source = 'procedural';
    } else {
      ({ group, source } = await loadModelGroup(assetUrl, fallback));
    }
  } catch (e) {
    console.error('[ThreeScenePanel] 模型加载失败', obj.name, e);
    group = obj.isCustom ? buildProceduralCustomImport() : buildProceduralModel(fallback);
    source = 'procedural';
  } finally {
    loadingSet.delete(obj.id);
  }

  if (!isObjectStillInScene(obj.id, generation)) {
    disposeObjectGroup(group);
    return;
  }
  if (meshMap.has(obj.id)) {
    disposeObjectGroup(group);
    return;
  }

  group.userData.objectId = obj.id;
  applyTransform(group, obj);

  const label = createLabel(obj.name);
  label.position.set(0, 1.2, 0);
  label.visible = showLabels.value;
  label.userData.isLabel = true;
  group.add(label);

  updatePortMarkers(group, obj, three.selectedObjectId === obj.id);
  scene?.add(group);
  meshMap.set(obj.id, group);
  three.setObjectModelSource(obj.id, source);
  syncConnections();

  if (obj.isCustom && three.selectedObjectId === obj.id) {
    focusCameraOnGroup(group);
    updateSelectionVisual();
  }
}

function syncMeshes() {
  if (!scene) return;
  const ids = new Set(three.sceneObjects.map((o) => o.id));
  meshMap.forEach((group, id) => {
    if (!ids.has(id)) {
      removeMeshFromScene(id, group);
    }
  });
  three.sceneObjects.forEach((obj) => {
    const group = meshMap.get(obj.id);
    if (group) {
      applyTransform(group, obj);
      group.children.forEach((c) => {
        if (c.userData.isLabel) c.visible = showLabels.value;
      });
      updatePortMarkers(group, obj, three.selectedObjectId === obj.id);
    } else {
      void ensureModel(obj);
    }
  });
  updateSelectionAttach();
}

function buildCablePoints(conn: SceneConnection): THREE.Vector3[] {
  const from = three.sceneObjects.find((o) => o.id === conn.fromId);
  const to = three.sceneObjects.find((o) => o.id === conn.toId);
  if (!from || !to) return [];

  const fromPort = from.ports.find((p) => p.id === conn.fromPortId);
  const toPort = to.ports.find((p) => p.id === conn.toPortId);
  const fromGroup = meshMap.get(from.id);
  const toGroup = meshMap.get(to.id);

  const toApprox = toPort
    ? getPortWorldPosition(to.position, to.rotation, to.scale, toPort.position)
    : new THREE.Vector3(to.position.x, to.position.y, to.position.z);
  const fromApprox = fromPort
    ? getPortWorldPosition(from.position, from.rotation, from.scale, fromPort.position)
    : new THREE.Vector3(from.position.x, from.position.y, from.position.z);

  const start = resolveSceneObjectAnchor({
    object: from,
    towardWorld: toApprox,
    mesh: fromGroup,
    portWorld: fromPort
      ? getPortWorldPosition(from.position, from.rotation, from.scale, fromPort.position)
      : undefined,
  });
  const end = resolveSceneObjectAnchor({
    object: to,
    towardWorld: fromApprox,
    mesh: toGroup,
    portWorld: toPort
      ? getPortWorldPosition(to.position, to.rotation, to.scale, toPort.position)
      : undefined,
  });

  return buildConnectionPathPoints({
    start,
    end,
    pathMode: conn.pathMode,
    objects: three.sceneObjects,
  });
}

function syncConnections() {
  if (!scene) return;
  const connIds = new Set(three.connections.map((c) => c.id));
  lineMap.forEach((line, id) => {
    if (!connIds.has(id)) {
      scene!.remove(line);
      lineMap.delete(id);
    }
  });
  three.connections.forEach((conn) => {
    const pts = buildCablePoints(conn);
    if (pts.length < 2) return;
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const color = CABLE_COLORS[conn.wireType] ?? 0x4fc3f7;
    let line = lineMap.get(conn.id);
    if (line) {
      line.geometry.dispose();
      line.geometry = geo;
      (line.material as THREE.LineBasicMaterial).color.set(color);
    } else {
      line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, linewidth: 2 }));
      scene!.add(line);
      lineMap.set(conn.id, line);
    }
  });
}

function updateSelectionAttach() {
  if (!transformCtrl) return;
  const selId = three.selectedObjectId;
  if (!selId || transformMode.value === 'select') {
    transformCtrl.detach();
    return;
  }
  const group = meshMap.get(selId);
  if (group) transformCtrl.attach(group);
}

function onTransformEnd() {
  const obj = three.sceneObjects.find((o) => o.id === three.selectedObjectId);
  const group = obj ? meshMap.get(obj.id) : null;
  if (!obj || !group) return;
  three.updateObjectTransform(obj.id, {
    position: { x: group.position.x, y: group.position.y, z: group.position.z },
    rotation: { x: group.rotation.x, y: group.rotation.y, z: group.rotation.z },
    scale: { x: group.scale.x, y: group.scale.y, z: group.scale.z },
  });
  syncConnections();
}

function updateSelectionVisual() {
  if (!scene) return;
  selectionHelperMap.forEach((helper) => {
    scene!.remove(helper);
  });
  selectionHelperMap.clear();

  const selId = three.selectedObjectId;
  if (!selId) return;
  const group = meshMap.get(selId);
  if (!group) return;
  const helper = new THREE.BoxHelper(group, 0x4fc3f7);
  scene.add(helper);
  selectionHelperMap.set(selId, helper);
}

function applyNavigationMode(mode: TransformMode) {
  if (!orbit) return;
  if (mode === 'select') {
    orbit.mouseButtons = {
      LEFT: null as unknown as THREE.MOUSE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
  } else {
    orbit.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
  }
}

function worldPointFromClient(clientX: number, clientY: number) {
  if (!containerRef.value || !camera) return null;
  const rect = containerRef.value.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const target = new THREE.Vector3();
  return raycaster.ray.intersectPlane(plane, target) ? target : null;
}

function findObjectIdFromHit(object: THREE.Object3D): string | null {
  let root: THREE.Object3D | null = object;
  while (root && !root.userData.objectId) root = root.parent;
  return (root?.userData.objectId as string) ?? null;
}

function pickObjectAt(event: PointerEvent) {
  if (!containerRef.value || !camera || !scene) return;
  const rect = containerRef.value.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  if (three.connectMode) {
    const markers: THREE.Object3D[] = [];
    meshMap.forEach((g) => g.traverse((c) => { if (c.userData.isPortMarker) markers.push(c); }));
    const portHits = raycaster.intersectObjects(markers, false);
    if (portHits.length) {
      const hit = portHits[0].object;
      const objectId = findObjectIdFromHit(hit);
      if (objectId) {
        three.pickConnectEndpoint(objectId, hit.userData.portId as string);
        return;
      }
    }
  }

  const pickables: THREE.Object3D[] = [];
  meshMap.forEach((g) => pickables.push(g));
  const hits = raycaster.intersectObjects(pickables, true);
  if (hits.length) {
    const objectId = findObjectIdFromHit(hits[0].object);
    if (objectId) {
      if (three.connectMode) {
        three.pickConnectEndpoint(objectId);
        return;
      }
      three.selectObject(objectId);
      updateSelectionAttach();
      updateSelectionVisual();
      return;
    }
  }
  if (transformMode.value === 'select') {
    three.selectObject(null);
    transformCtrl?.detach();
    updateSelectionVisual();
  }
}

function onDragOver(event: DragEvent) {
  if (event.dataTransfer?.types.includes('application/x-sec-model-id')) {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  }
}

async function onDrop(event: DragEvent) {
  event.preventDefault();
  const manifestId = event.dataTransfer?.getData('application/x-sec-model-id');
  if (!manifestId) return;
  const point = worldPointFromClient(event.clientX, event.clientY);
  if (!point) return;
  const manifest = findManifest(manifestId);
  const legacyId = manifest?.legacyTemplateId ?? manifestId;
  const y = manifest?.category === 'rack' ? 0 : manifest?.category === 'auxiliary' ? 0 : 0.9;
  await three.addModelAtPosition(manifestId, legacyId, { x: point.x, y, z: point.z });
}

function onPointerDown(event: PointerEvent) {
  pointerDownX = event.clientX;
  pointerDownY = event.clientY;
}

function onPointerUp(event: PointerEvent) {
  if (event.button !== 0) return;
  const dx = event.clientX - pointerDownX;
  const dy = event.clientY - pointerDownY;
  if (dx * dx + dy * dy > 36) return;
  pickObjectAt(event);
}

function onPointerMove(event: MouseEvent) {
  if (!containerRef.value || !camera) return;
  const rect = containerRef.value.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const markers: THREE.Object3D[] = [];
  meshMap.forEach((g) => g.traverse((c) => { if (c.userData.isPortMarker) markers.push(c); }));
  const hits = raycaster.intersectObjects(markers, false);
  if (hits[0]?.object.userData.portLabel) {
    containerRef.value.title = hits[0].object.userData.portLabel as string;
  } else {
    containerRef.value.title = '';
  }
}

function initScene() {
  if (!containerRef.value) return;
  const w = containerRef.value.clientWidth;
  const h = containerRef.value.clientHeight;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060d18);

  camera = new THREE.PerspectiveCamera(50, w / h, 0.1, 200);
  camera.position.copy(DEFAULT_CAMERA.pos);

  const ambient = new THREE.AmbientLight(0xffffff, 0.55);
  scene.add(ambient);
  const dir = new THREE.DirectionalLight(0xffffff, 0.9);
  dir.position.set(6, 12, 8);
  dir.castShadow = true;
  scene.add(dir);

  scene.add(new THREE.GridHelper(20, 20, 0x1e3a5f, 0x0f1a2e));
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 20),
    new THREE.MeshStandardMaterial({ color: 0x0a1420, roughness: 1 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  containerRef.value.appendChild(renderer.domElement);

  labelRenderer = new CSS2DRenderer();
  labelRenderer.setSize(w, h);
  labelRenderer.domElement.style.position = 'absolute';
  labelRenderer.domElement.style.top = '0';
  labelRenderer.domElement.style.pointerEvents = 'none';
  containerRef.value.appendChild(labelRenderer.domElement);

  orbit = new OrbitControls(camera, renderer.domElement);
  orbit.target.copy(DEFAULT_CAMERA.target);
  orbit.enableDamping = true;

  transformCtrl = new TransformControls(camera, renderer.domElement);
  transformCtrl.setMode('translate');
  transformCtrl.addEventListener('dragging-changed', (e) => {
    if (orbit) orbit.enabled = !e.value;
  });
  transformCtrl.addEventListener('objectChange', () => syncConnections());
  transformCtrl.addEventListener('mouseUp', onTransformEnd);
  scene.add(transformCtrl);

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointermove', onPointerMove);

  syncMeshes();
  syncConnections();
  updateSelectionVisual();
  applyNavigationMode(transformMode.value);

  const animate = () => {
    orbit?.update();
    selectionHelperMap.forEach((helper) => helper.update());
    if (renderer && scene && camera) {
      renderer.render(scene, camera);
      labelRenderer?.render(scene, camera);
    }
    animationId = requestAnimationFrame(animate);
  };
  animate();
}

function onResize() {
  if (!containerRef.value || !camera || !renderer || !labelRenderer) return;
  const w = containerRef.value.clientWidth;
  const h = containerRef.value.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  labelRenderer.setSize(w, h);
}

function destroyScene() {
  cancelAnimationFrame(animationId);
  renderer?.domElement.removeEventListener('pointerdown', onPointerDown);
  renderer?.domElement.removeEventListener('pointerup', onPointerUp);
  renderer?.domElement.removeEventListener('pointermove', onPointerMove);
  selectionHelperMap.forEach((helper) => scene?.remove(helper));
  selectionHelperMap.clear();
  transformCtrl?.dispose();
  meshMap.clear();
  lineMap.clear();
  renderer?.dispose();
  renderer?.domElement.remove();
  labelRenderer?.domElement.remove();
  renderer = null;
  labelRenderer = null;
  scene = null;
  camera = null;
  orbit = null;
  transformCtrl = null;
}

function setMode(mode: TransformMode) {
  transformMode.value = mode;
  if (!transformCtrl) return;
  if (mode === 'select') {
    transformCtrl.detach();
    transformCtrl.enabled = false;
  } else {
    transformCtrl.enabled = true;
    transformCtrl.setMode(mode);
    updateSelectionAttach();
  }
  applyNavigationMode(mode);
  updateSelectionVisual();
}

function resetCamera() {
  camera?.position.copy(DEFAULT_CAMERA.pos);
  orbit?.target.copy(DEFAULT_CAMERA.target);
  orbit?.update();
}

async function clearScene() {
  try {
    await ElMessageBox.confirm(
      '将移除场景中全部设备与连线，端子/线槽规则保留。是否继续？',
      '清空场景',
      { type: 'warning', confirmButtonText: '清空', cancelButtonText: '取消' },
    );
    sceneGeneration += 1;
    three.clearScene();
    flushSceneVisuals();
  } catch {
    /* cancelled */
  }
}

onMounted(() => {
  initScene();
  window.addEventListener('resize', onResize);
});

onUnmounted(() => {
  window.removeEventListener('resize', onResize);
  destroyScene();
});

watch(
  () => [three.sceneObjects, three.connections, three.selectedObjectId],
  () => {
    syncMeshes();
    syncConnections();
    updateSelectionVisual();
  },
  { deep: true },
);
</script>

<template>
  <div class="scene-panel">
    <ThreeEditorToolbar
      @mode="setMode"
      @delete="three.deleteSelectedObject()"
      @duplicate="three.duplicateSelectedObject()"
      @align-rack="three.alignSelectedToRack()"
      @align-ground="three.alignSelectedToGround()"
      @align-center="three.alignSelectedCenter()"
      @reset-camera="resetCamera"
      @clear-scene="clearScene"
      @toggle-ports="(v) => { showPorts = v; syncMeshes(); }"
      @toggle-labels="(v) => { showLabels = v; syncMeshes(); }"
    />
    <div class="scene-viewport">
      <div
        ref="containerRef"
        class="three-canvas-host"
        @dragover="onDragOver"
        @drop="onDrop"
      />
      <div class="scene-hint">
        拖拽左侧设备到画布 · 连线模式：点选端子或设备 · 网格吸附 {{ three.gridSnapEnabled ? '开' : '关' }}
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.scene-panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  background: transparent;
  overflow: hidden;
}

.scene-viewport {
  flex: 1;
  position: relative;
  min-height: 0;
}

.three-canvas-host {
  width: 100%;
  height: 100%;
  min-height: 320px;
}

.scene-hint {
  position: absolute;
  bottom: 8px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 11px;
  color: var(--text-muted);
  background: rgba(0, 0, 0, 0.55);
  padding: 4px 12px;
  border-radius: 4px;
  pointer-events: none;
}

:global(.three-obj-label) {
  padding: 2px 8px;
  background: rgba(12, 24, 41, 0.85);
  border: 1px solid rgba(79, 195, 247, 0.5);
  border-radius: 4px;
  color: #e8f4ff;
  font-size: 11px;
  white-space: nowrap;
}
</style>

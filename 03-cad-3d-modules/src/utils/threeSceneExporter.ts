import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { findManifest } from '@/data/threeModelManifest';
import { loadModelGroup, loadGlbFromUrl, buildProceduralCustomImport } from '@/utils/threeModelLoader';
import { CABLE_COLORS } from '@/utils/threeProceduralModels';
import { getPortWorldPosition } from '@/utils/threePortRules';
import { buildConnectionPathPoints } from '@/utils/threeCableTrayRouting';
import { resolveSceneObjectAnchor } from '@/utils/threeModelSurface';
import { compressGlbBuffer } from '@/utils/glbCompress';
import { createConfiguredGltfLoader } from '@/utils/gltfLoaderSetup';
import type { SceneObjectPayload, ConnectionPayload, PortPayload } from '@/adapters/threeEditorAdapter';

export interface ExportSceneOptions {
  /** 是否包含导出用灯光（压缩版可省略，预览器自带光照） */
  includeLights?: boolean;
  /** 连线圆柱径向分段，压缩时可降低以减小体积 */
  wireRadialSegments?: number;
}

export type ExportObjectPayload = SceneObjectPayload & {
  customAssetUrl?: string;
  ports?: PortPayload[];
};

export type ExportConnectionPayload = Pick<
  ConnectionPayload,
  'id' | 'fromId' | 'toId' | 'fromPortId' | 'toPortId' | 'wireType' | 'pathMode' | 'label'
>;

async function buildObjectGroup(obj: ExportObjectPayload): Promise<THREE.Group> {
  let group: THREE.Group;

  if (obj.isCustom && obj.customAssetUrl) {
    ({ group } = await loadGlbFromUrl(obj.customAssetUrl));
  } else if (obj.isCustom) {
    group = buildProceduralCustomImport();
  } else {
    const manifest = findManifest(obj.manifestId ?? obj.templateId);
    const fallback = manifest?.fallbackType ?? 'procedural-camera-fixed';
    const assetUrl = manifest?.assetUrl ?? '';
    ({ group } = await loadModelGroup(assetUrl, fallback));
  }

  const manifest = findManifest(obj.manifestId ?? obj.templateId);
  group.name = obj.name || manifest?.name || 'Device';
  group.position.set(obj.position.x, obj.position.y, obj.position.z);
  group.rotation.set(
    obj.rotation?.x ?? 0,
    obj.rotation?.y ?? 0,
    obj.rotation?.z ?? 0,
  );
  group.scale.set(obj.scale.x, obj.scale.y, obj.scale.z);
  stripNonMeshContent(group);
  group.userData.objectId = obj.id;
  group.userData.manifestId = obj.manifestId ?? obj.templateId;
  return group;
}

function stripNonMeshContent(root: THREE.Object3D) {
  const remove: THREE.Object3D[] = [];
  root.traverse((child) => {
    if (child.userData.isPortMarker || child.userData.isLabel) remove.push(child);
    if ((child as THREE.Light).isLight) remove.push(child);
  });
  remove.forEach((c) => c.parent?.remove(c));
}

function buildExportCablePoints(
  conn: ExportConnectionPayload,
  objectMap: Map<string, ExportObjectPayload>,
  objects: ExportObjectPayload[],
  groupMap: Map<string, THREE.Group>,
): THREE.Vector3[] {
  const from = objectMap.get(conn.fromId);
  const to = objectMap.get(conn.toId);
  if (!from || !to) return [];

  const fromRot = from.rotation ?? { x: 0, y: 0, z: 0 };
  const toRot = to.rotation ?? { x: 0, y: 0, z: 0 };
  const fromPort = from.ports?.find((p) => p.id === conn.fromPortId);
  const toPort = to.ports?.find((p) => p.id === conn.toPortId);
  const fromGroup = groupMap.get(conn.fromId);
  const toGroup = groupMap.get(conn.toId);

  const toApprox = toPort
    ? getPortWorldPosition(to.position, toRot, to.scale, toPort.position)
    : new THREE.Vector3(to.position.x, to.position.y, to.position.z);
  const fromApprox = fromPort
    ? getPortWorldPosition(from.position, fromRot, from.scale, fromPort.position)
    : new THREE.Vector3(from.position.x, from.position.y, from.position.z);

  const start = resolveSceneObjectAnchor({
    object: {
      manifestId: from.manifestId ?? from.templateId,
      templateId: from.templateId,
      position: from.position,
      rotation: fromRot,
      scale: from.scale,
    },
    towardWorld: toApprox,
    mesh: fromGroup,
    portWorld: fromPort
      ? getPortWorldPosition(from.position, fromRot, from.scale, fromPort.position)
      : undefined,
  });
  const end = resolveSceneObjectAnchor({
    object: {
      manifestId: to.manifestId ?? to.templateId,
      templateId: to.templateId,
      position: to.position,
      rotation: toRot,
      scale: to.scale,
    },
    towardWorld: fromApprox,
    mesh: toGroup,
    portWorld: toPort
      ? getPortWorldPosition(to.position, toRot, to.scale, toPort.position)
      : undefined,
  });

  return buildConnectionPathPoints({
    start,
    end,
    pathMode: conn.pathMode,
    objects,
  });
}

/** 将连线导出为可见圆柱网格（GLB 预览器可正常显示） */
function buildWireMeshGroup(
  conn: ExportConnectionPayload,
  points: THREE.Vector3[],
  radialSegments = 8,
): THREE.Group {
  const group = new THREE.Group();
  group.name = `Wire_${conn.label || conn.id}`;
  group.userData.connectionId = conn.id;
  group.userData.wireType = conn.wireType;
  group.userData.pathMode = conn.pathMode ?? 'direct';

  const color = CABLE_COLORS[conn.wireType] ?? 0x4fc3f7;
  const material = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.35,
    metalness: 0.1,
    roughness: 0.6,
  });
  const radius = conn.wireType === 'power' ? 0.018 : 0.012;

  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.002) continue;

    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, len, radialSegments),
      material,
    );
    seg.name = `WireSegment_${conn.id}_${i}`;
    seg.position.copy(a).add(b).multiplyScalar(0.5);
    seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    group.add(seg);
  }

  return group;
}

function buildConnectionWireGroups(
  objects: ExportObjectPayload[],
  connections: ExportConnectionPayload[],
  groupMap: Map<string, THREE.Group>,
  wireRadialSegments = 8,
): THREE.Group[] {
  const objectMap = new Map(objects.map((o) => [o.id, o]));
  const wires: THREE.Group[] = [];

  for (const conn of connections) {
    const points = buildExportCablePoints(conn, objectMap, objects, groupMap);
    if (points.length < 2) continue;
    wires.push(buildWireMeshGroup(conn, points, wireRadialSegments));
  }

  return wires;
}

export async function buildExportSceneRoot(
  objects: ExportObjectPayload[],
  connections: ExportConnectionPayload[] = [],
  options: ExportSceneOptions = {},
): Promise<THREE.Group> {
  const includeLights = options.includeLights ?? true;
  const wireRadialSegments = options.wireRadialSegments ?? 8;

  const root = new THREE.Group();
  root.name = 'SecuritySimScene';

  if (includeLights) {
    const ambient = new THREE.AmbientLight(0xffffff, 0.6);
    ambient.name = 'ExportAmbientLight';
    root.add(ambient);

    const dir = new THREE.DirectionalLight(0xffffff, 0.8);
    dir.position.set(4, 8, 6);
    dir.name = 'ExportDirectionalLight';
    root.add(dir);
  }

  const groupMap = new Map<string, THREE.Group>();
  for (const obj of objects) {
    const group = await buildObjectGroup(obj);
    groupMap.set(obj.id, group);
    root.add(group);
  }

  const wiresGroup = new THREE.Group();
  wiresGroup.name = 'Connections';
  for (const wire of buildConnectionWireGroups(objects, connections, groupMap, wireRadialSegments)) {
    wiresGroup.add(wire);
  }
  if (wiresGroup.children.length > 0) {
    root.add(wiresGroup);
  }

  return root;
}

function exportRootToGlbBuffer(root: THREE.Object3D): Promise<ArrayBuffer> {
  const exporter = new GLTFExporter();
  return new Promise((resolve, reject) => {
    try {
      exporter.parse(
        root,
        (result) => {
          if (result instanceof ArrayBuffer) {
            resolve(result);
            return;
          }
          reject(new Error('GLTFExporter 未返回二进制 GLB'));
        },
        { binary: true, onlyVisible: true, truncateDrawRange: true },
      );
    } catch (err) {
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

async function loadGlbScene(blob: Blob): Promise<THREE.Group> {
  const loader = await createConfiguredGltfLoader();
  const url = URL.createObjectURL(blob);
  try {
    const gltf = await loader.loadAsync(url);
    return gltf.scene;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function getSceneBounds(root: THREE.Object3D): THREE.Vector3 {
  const box = new THREE.Box3().setFromObject(root);
  return box.getSize(new THREE.Vector3());
}

function countMeshes(root: THREE.Object3D): number {
  let meshCount = 0;
  root.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) meshCount += 1;
  });
  return meshCount;
}

export async function exportObjectsToGlb(
  objects: ExportObjectPayload[],
  connections: ExportConnectionPayload[] = [],
): Promise<{
  buffer: ArrayBuffer;
  blob: Blob;
  objectCount: number;
  meshCount: number;
  connectionCount: number;
}> {
  const root = await buildExportSceneRoot(objects, connections);
  let meshCount = 0;
  root.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) meshCount += 1;
  });

  const buffer = await exportRootToGlbBuffer(root);
  disposeObject(root);

  if (buffer.byteLength < 12) {
    throw new Error('GLB 导出失败：文件过小');
  }

  const view = new DataView(buffer);
  const magic = view.getUint32(0, true);
  if (magic !== 0x46546c67) {
    throw new Error('GLB 导出失败：无效 glTF 魔数');
  }

  return {
    buffer,
    blob: new Blob([buffer], { type: 'model/gltf-binary' }),
    objectCount: objects.length,
    meshCount,
    connectionCount: connections.length,
  };
}

export async function exportObjectsToCompressedGlb(
  objects: ExportObjectPayload[],
  sourceSizeBytes: number,
  connections: ExportConnectionPayload[] = [],
): Promise<{
  buffer: ArrayBuffer;
  blob: Blob;
  ratioPercent: number;
  ratioOk: boolean;
  method: string;
}> {
  const root = await buildExportSceneRoot(objects, connections, {
    includeLights: false,
    wireRadialSegments: 6,
  });
  const rawBuffer = await exportRootToGlbBuffer(root);
  disposeObject(root);

  const compressed = await compressGlbBuffer(rawBuffer, 0.8);

  const ratioPercent =
    sourceSizeBytes > 0
      ? Math.round((compressed.buffer.byteLength / sourceSizeBytes) * 1000) / 10
      : compressed.ratioPercent;

  return {
    buffer: compressed.buffer,
    blob: new Blob([compressed.buffer], { type: 'model/gltf-binary' }),
    ratioPercent,
    ratioOk: ratioPercent <= 80,
    method: compressed.method,
  };
}

export async function verifyGlbQuality(
  originalBlob: Blob,
  compressedBlob: Blob,
): Promise<{ ok: boolean; issues: string[] }> {
  const issues: string[] = [];
  let originalScene: THREE.Group | null = null;
  let compressedScene: THREE.Group | null = null;

  try {
    originalScene = await loadGlbScene(originalBlob);
    compressedScene = await loadGlbScene(compressedBlob);

    const origMeshes = countMeshes(originalScene);
    const compMeshes = countMeshes(compressedScene);
    if (compMeshes === 0) {
      issues.push('压缩后场景无网格');
    } else if (origMeshes > 0 && compMeshes < Math.max(1, Math.floor(origMeshes * 0.15))) {
      issues.push(`网格数量异常减少（${origMeshes} → ${compMeshes}）`);
    }

    const origSize = getSceneBounds(originalScene);
    const compSize = getSceneBounds(compressedScene);
    const dims = ['x', 'y', 'z'] as const;
    for (const axis of dims) {
      const o = origSize[axis];
      const c = compSize[axis];
      if (o < 0.001) continue;
      const diff = Math.abs(o - c) / o;
      if (diff > 0.02) {
        issues.push(`尺寸偏差 ${axis.toUpperCase()} 轴超过 2%（${(diff * 100).toFixed(1)}%）`);
      }
    }
  } catch (e) {
    issues.push(e instanceof Error ? e.message : '质量对比失败');
  } finally {
    if (originalScene) disposeObject(originalScene);
    if (compressedScene) disposeObject(compressedScene);
  }

  return { ok: issues.length === 0, issues };
}

export async function measureGlbLoadTime(blob: Blob): Promise<number> {
  const start = performance.now();
  try {
    const scene = await loadGlbScene(blob);
    const meshCount = countMeshes(scene);
    if (meshCount === 0) {
      throw new Error('GLB 内无网格');
    }
    disposeObject(scene);
    return Math.round(performance.now() - start);
  } catch (e) {
    throw e;
  }
}

export async function verifyGlbIntegrity(blob: Blob, expectedObjectCount: number): Promise<{
  ok: boolean;
  meshCount: number;
  loadTimeMs: number;
  issues: string[];
}> {
  const issues: string[] = [];
  const loadTimeMs = await measureGlbLoadTime(blob).catch((e) => {
    issues.push(e instanceof Error ? e.message : 'GLB 加载失败');
    return -1;
  });

  if (loadTimeMs < 0) {
    return { ok: false, meshCount: 0, loadTimeMs: 0, issues };
  }
  if (loadTimeMs > 5000) {
    issues.push(`加载耗时 ${loadTimeMs}ms 超过 5 秒`);
  }

  try {
    const scene = await loadGlbScene(blob);
    const meshCount = countMeshes(scene);
    disposeObject(scene);
    if (meshCount === 0) issues.push('场景无模型网格');
    if (expectedObjectCount > 0 && meshCount === 0) {
      issues.push(`模型缺失：场景内无有效网格`);
    }
    return {
      ok: issues.length === 0,
      meshCount,
      loadTimeMs,
      issues,
    };
  } catch (e) {
    issues.push(e instanceof Error ? e.message : 'GLB 解析失败');
    return { ok: false, meshCount: 0, loadTimeMs, issues };
  }
}

function disposeObject(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.geometry?.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    }
  });
}

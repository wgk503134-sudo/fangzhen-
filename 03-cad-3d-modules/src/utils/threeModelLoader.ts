import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { ProceduralFallbackType } from '@/data/threeModelManifest';
import { buildProceduralModel } from '@/utils/threeProceduralModels';

const loader = new GLTFLoader();

function prepareGltfGroup(gltf: { scene: THREE.Group }): THREE.Group {
  const group = new THREE.Group();
  const scene = gltf.scene;
  scene.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
  group.add(scene);
  group.userData.glbLoaded = true;
  return group;
}

/** 从 URL / Blob URL 加载 GLB/GLTF */
export async function loadGlbFromUrl(url: string): Promise<{ group: THREE.Group; source: 'glb' }> {
  const gltf = await loader.loadAsync(url);
  return { group: prepareGltfGroup(gltf), source: 'glb' };
}

/** 计算自定义模型统一缩放，使最大边长约 targetMaxDim 米 */
export function computeCustomModelFitScale(group: THREE.Group, targetMaxDim = 1.5): number {
  const box = new THREE.Box3().setFromObject(group);
  if (box.isEmpty()) return 1;
  const size = new THREE.Vector3();
  box.getSize(size);
  const maxDim = Math.max(size.x, size.y, size.z, 1e-4);
  return targetMaxDim / maxDim;
}

/** 根据未缩放的 GLB 包围盒计算放置高度，使模型底面落在地面 */
export function computeCustomModelGroundY(group: THREE.Group, fitScale: number): number {
  const box = new THREE.Box3().setFromObject(group);
  if (box.isEmpty()) return 0.5;
  return -box.min.y * fitScale + 0.02;
}

export function buildProceduralCustomImport(): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.1, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x26c6da, metalness: 0.35, roughness: 0.55 }),
  );
  body.position.y = 0.55;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.08, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x00838f, metalness: 0.5, roughness: 0.4 }),
  );
  cap.position.y = 1.14;
  group.add(cap);
  return group;
}

export async function loadModelGroup(
  assetUrl: string,
  fallbackType: ProceduralFallbackType,
): Promise<{ group: THREE.Group; source: 'glb' | 'procedural' }> {
  try {
    return await loadGlbFromUrl(assetUrl);
  } catch {
    return { group: buildProceduralModel(fallbackType), source: 'procedural' };
  }
}

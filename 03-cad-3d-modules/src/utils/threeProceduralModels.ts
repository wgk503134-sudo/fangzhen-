import * as THREE from 'three';
import type { ProceduralFallbackType } from '@/data/threeModelManifest';

function mat(color: number | string, opts: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, metalness: 0.25, roughness: 0.65, ...opts });
}

function addMesh(
  group: THREE.Group,
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  pos: { x: number; y: number; z: number },
  rot?: THREE.Euler,
) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(pos.x, pos.y, pos.z);
  if (rot) m.rotation.copy(rot);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

function buildCameraFixed(): THREE.Group {
  const g = new THREE.Group();
  const white = mat(0xeceff1);
  const dark = mat(0x212121, { metalness: 0.5 });
  addMesh(g, new THREE.BoxGeometry(0.55, 0.35, 0.9), white, { x: 0, y: 0.55, z: 0 });
  addMesh(g, new THREE.CylinderGeometry(0.12, 0.14, 0.22, 16), dark, { x: 0, y: 0.55, z: 0.52 }, new THREE.Euler(Math.PI / 2, 0, 0));
  addMesh(g, new THREE.TorusGeometry(0.14, 0.02, 8, 24), mat(0x111111), { x: 0, y: 0.55, z: 0.64 }, new THREE.Euler(Math.PI / 2, 0, 0));
  addMesh(g, new THREE.CylinderGeometry(0.04, 0.04, 0.35, 8), mat(0x607d8b), { x: 0, y: 0.35, z: -0.1 });
  addMesh(g, new THREE.CylinderGeometry(0.18, 0.22, 0.06, 16), mat(0x455a64), { x: 0, y: 0.03, z: 0 });
  addMesh(g, new THREE.BoxGeometry(0.4, 0.12, 0.04), mat(0x263238), { x: 0, y: 0.45, z: -0.46 });
  addMesh(g, new THREE.BoxGeometry(0.08, 0.06, 0.02), mat(0x4fc3f7), { x: 0, y: 0.45, z: -0.48 });
  return g;
}

function buildCameraPtz(): THREE.Group {
  const g = new THREE.Group();
  addMesh(g, new THREE.CylinderGeometry(0.35, 0.4, 0.12, 24), mat(0x455a64), { x: 0, y: 0.06, z: 0 });
  addMesh(g, new THREE.SphereGeometry(0.32, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x90a4ae, { transparent: true, opacity: 0.85 }), { x: 0, y: 0.35, z: 0 });
  addMesh(g, new THREE.SphereGeometry(0.1, 12, 12), mat(0x111111), { x: 0, y: 0.38, z: 0.28 });
  addMesh(g, new THREE.CylinderGeometry(0.08, 0.1, 0.15, 12), mat(0x37474f), { x: 0, y: 0.2, z: 0 });
  return g;
}

function buildAccessController(): THREE.Group {
  const g = new THREE.Group();
  addMesh(g, new THREE.BoxGeometry(0.5, 1.1, 0.12), mat(0x263238), { x: 0, y: 0.55, z: 0 });
  addMesh(g, new THREE.BoxGeometry(0.38, 0.22, 0.02), mat(0x1a237e), { x: 0, y: 0.75, z: 0.07 });
  for (let i = 0; i < 3; i++) {
    addMesh(g, new THREE.CylinderGeometry(0.035, 0.035, 0.02, 12), mat(0x37474f), { x: -0.12 + i * 0.12, y: 0.45, z: 0.07 });
  }
  addMesh(g, new THREE.BoxGeometry(0.42, 0.35, 0.04), mat(0x37474f), { x: 0, y: 0.18, z: 0.08 });
  for (let i = 0; i < 6; i++) {
    addMesh(g, new THREE.BoxGeometry(0.04, 0.08, 0.03), mat(i % 2 ? 0xff7043 : 0x4fc3f7), { x: -0.2 + i * 0.08, y: 0.18, z: 0.1 });
  }
  return g;
}

function buildVisitorIntercom(): THREE.Group {
  const g = new THREE.Group();
  addMesh(g, new THREE.BoxGeometry(0.42, 0.75, 0.1), mat(0x455a64), { x: 0, y: 0.38, z: 0 });
  addMesh(g, new THREE.CircleGeometry(0.06, 16), mat(0x111111), { x: 0, y: 0.55, z: 0.06 });
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      addMesh(g, new THREE.CylinderGeometry(0.012, 0.012, 0.02, 6), mat(0x263238), { x: -0.09 + c * 0.06, y: 0.35 - r * 0.06, z: 0.06 });
    }
  }
  addMesh(g, new THREE.CylinderGeometry(0.08, 0.08, 0.03, 16), mat(0xf44336), { x: 0, y: 0.15, z: 0.06 });
  return g;
}

function buildSecurityBench(): THREE.Group {
  const g = new THREE.Group();
  const metal = mat(0x78909c, { metalness: 0.6 });
  addMesh(g, new THREE.BoxGeometry(2.2, 0.08, 1.1), mat(0x546e7a), { x: 0, y: 0.85, z: 0 });
  addMesh(g, new THREE.BoxGeometry(0.08, 0.85, 0.08), metal, { x: -0.95, y: 0.42, z: -0.45 });
  addMesh(g, new THREE.BoxGeometry(0.08, 0.85, 0.08), metal, { x: 0.95, y: 0.42, z: -0.45 });
  addMesh(g, new THREE.BoxGeometry(0.08, 0.85, 0.08), metal, { x: -0.95, y: 0.42, z: 0.45 });
  addMesh(g, new THREE.BoxGeometry(0.08, 0.85, 0.08), metal, { x: 0.95, y: 0.42, z: 0.45 });
  addMesh(g, new THREE.BoxGeometry(1.8, 1.2, 0.04), mat(0x607d8b), { x: 0, y: 0.65, z: -0.48 });
  addMesh(g, new THREE.BoxGeometry(1.6, 0.12, 0.25), mat(0x455a64), { x: 0, y: 0.06, z: 0.35 });
  return g;
}

function buildCableTray(): THREE.Group {
  const g = new THREE.Group();
  const trayMat = mat(0x8d6e63, { transparent: true, opacity: 0.75 });
  addMesh(g, new THREE.BoxGeometry(3, 0.08, 0.55), trayMat, { x: 0, y: 0.04, z: 0 });
  addMesh(g, new THREE.BoxGeometry(3, 0.12, 0.04), trayMat, { x: 0, y: 0.08, z: 0.26 });
  addMesh(g, new THREE.BoxGeometry(3, 0.12, 0.04), trayMat, { x: 0, y: 0.08, z: -0.26 });
  return g;
}

function buildWeakCurrentBox(): THREE.Group {
  const g = new THREE.Group();
  addMesh(g, new THREE.BoxGeometry(0.55, 0.75, 0.35), mat(0x5e35b1), { x: 0, y: 0.38, z: 0 });
  addMesh(g, new THREE.SphereGeometry(0.04, 8, 8), mat(0x66bb6a, { emissive: 0x33691e, emissiveIntensity: 0.8 }), { x: -0.15, y: 0.55, z: 0.18 });
  addMesh(g, new THREE.SphereGeometry(0.04, 8, 8), mat(0xff7043, { emissive: 0xbf360c, emissiveIntensity: 0.5 }), { x: 0.15, y: 0.55, z: 0.18 });
  return g;
}

function buildNetworkSwitch(): THREE.Group {
  const g = new THREE.Group();
  addMesh(g, new THREE.BoxGeometry(1.1, 0.22, 0.75), mat(0x263238), { x: 0, y: 0.11, z: 0 });
  for (let i = 0; i < 8; i++) {
    addMesh(g, new THREE.BoxGeometry(0.06, 0.04, 0.04), mat(0x4fc3f7), { x: -0.42 + i * 0.12, y: 0.14, z: 0.32 });
  }
  addMesh(g, new THREE.BoxGeometry(0.12, 0.06, 0.04), mat(0xff7043), { x: 0.48, y: 0.14, z: -0.28 });
  return g;
}

function buildDecoder(): THREE.Group {
  const g = new THREE.Group();
  addMesh(g, new THREE.BoxGeometry(0.95, 0.28, 0.65), mat(0x37474f), { x: 0, y: 0.14, z: 0 });
  addMesh(g, new THREE.BoxGeometry(0.12, 0.08, 0.03), mat(0x4fc3f7), { x: 0, y: 0.1, z: 0.34 });
  addMesh(g, new THREE.BoxGeometry(0.14, 0.05, 0.03), mat(0x78909c), { x: -0.28, y: 0.1, z: 0.34 });
  addMesh(g, new THREE.BoxGeometry(0.1, 0.06, 0.03), mat(0xff7043), { x: 0.28, y: 0.1, z: 0.34 });
  return g;
}

const BUILDERS: Record<ProceduralFallbackType, () => THREE.Group> = {
  'procedural-camera-fixed': buildCameraFixed,
  'procedural-camera-ptz': buildCameraPtz,
  'procedural-access-controller': buildAccessController,
  'procedural-visitor-intercom': buildVisitorIntercom,
  'procedural-security-bench': buildSecurityBench,
  'procedural-cable-tray': buildCableTray,
  'procedural-weak-current-box': buildWeakCurrentBox,
  'procedural-network-switch': buildNetworkSwitch,
  'procedural-decoder': buildDecoder,
};

export function buildProceduralModel(fallbackType: ProceduralFallbackType): THREE.Group {
  const builder = BUILDERS[fallbackType];
  return builder ? builder() : buildCameraFixed();
}

export function createPortMarker(color = 0x4fc3f7): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.SphereGeometry(0.035, 10, 10),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35 }),
  );
}

export const CABLE_COLORS: Record<string, number> = {
  network: 0x4fc3f7,
  power: 0xff7043,
  rs485: 0xffca28,
  alarm: 0xef5350,
  unlock: 0xab47bc,
  control: 0x66bb6a,
  coax: 0xffca28,
};

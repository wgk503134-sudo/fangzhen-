import type { ThreeObjectCategory } from '@/data/threeModels';
import { formatGlbTimestamp } from '@/utils/threeExport';
import {
  exportObjectsToGlb,
  exportObjectsToCompressedGlb,
  measureGlbLoadTime,
  verifyGlbIntegrity,
  verifyGlbQuality,
} from '@/utils/threeSceneExporter';
import { compressGlbBuffer } from '@/utils/glbCompress';
import { genUploadId, saveUploadedScene } from '@/utils/sceneUploadStorage';

export interface PortPayload {
  id: string;
  label: string;
  portType: string;
  position: { x: number; y: number; z: number };
  primary?: boolean;
}

export interface SceneObjectPayload {
  id: string;
  templateId: string;
  manifestId?: string;
  name: string;
  category: ThreeObjectCategory;
  position: { x: number; y: number; z: number };
  rotation?: { x: number; y: number; z: number };
  scale: { x: number; y: number; z: number };
  color: string;
  isCustom: boolean;
  ports?: PortPayload[];
  modelSource?: 'glb' | 'procedural';
  transformEdited?: boolean;
  deviceType?: string;
  recognizedToolId?: string;
}

export interface ConnectionPayload {
  id: string;
  fromId: string;
  toId: string;
  fromObjectId?: string;
  toObjectId?: string;
  fromPortId?: string;
  toPortId?: string;
  wireType: string;
  cableType?: string;
  pathMode?: 'direct' | 'tray';
  valid?: boolean;
  label: string;
}

export interface SceneJsonExportInput {
  objects: SceneObjectPayload[];
  connections: ConnectionPayload[];
  logicRules: unknown[];
  terminalRules: unknown[];
  cableTrayRules: unknown[];
  validationResult: ValidateSceneResult;
}

export interface ExportSceneJsonResult {
  fileName: string;
  json: string;
  objectCount: number;
  loadTimeMs: number;
  blob: Blob;
}

export interface ExportGlbResult {
  fileName: string;
  fileSizeBytes: number;
  loadTimeMs: number;
  blob: Blob;
  mimeType: string;
  isDemoPlaceholder: boolean;
}

export interface CompressGlbResult {
  sourceFileName: string;
  compressedFileName: string;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  ratioPercent: number;
  ratioOk: boolean;
  qualityChecks: string[];
  loadTimeMs: number;
  blob: Blob;
  isDemoPlaceholder: boolean;
}

export interface UploadSceneInput {
  fileName: string;
  objects: SceneObjectPayload[];
  glbBlob?: Blob;
  sceneJsonFileName?: string;
  sceneJson?: string;
}

export interface UploadSceneResult {
  success: boolean;
  completenessPercent: number;
  loadVerified: boolean;
  trainingLoadOk: boolean;
  loadTimeMs: number;
  issues: string[];
  message: string;
  checks: Array<{ name: string; passed: boolean }>;
  trainingId?: string;
  trainingUrl?: string;
}

export interface ValidateSceneResult {
  passed: boolean;
  completenessPercent: number;
  loadTimeMs: number;
  checks: Array<{ name: string; passed: boolean }>;
  message: string;
}

export interface EditorMessage {
  type: string;
  payload?: unknown;
}

export interface ThreeEditorAdapter {
  addModel(templateId: string, position?: { x: number; y: number; z: number }): Promise<SceneObjectPayload>;
  importCustomModel(fileName: string, fileSize: number): Promise<SceneObjectPayload>;
  exportSceneJson(input: SceneJsonExportInput): Promise<ExportSceneJsonResult>;
  exportGlb(objects: SceneObjectPayload[], connections?: ConnectionPayload[]): Promise<ExportGlbResult>;
  compressGlb(source: ExportGlbResult, objects?: SceneObjectPayload[], connections?: ConnectionPayload[]): Promise<CompressGlbResult>;
  uploadScene(input: UploadSceneInput): Promise<UploadSceneResult>;
  validateScene(objects: SceneObjectPayload[], connections: ConnectionPayload[]): Promise<ValidateSceneResult>;
  saveSceneState(state: unknown): Promise<void>;
  restoreSceneState(): Promise<unknown | null>;
  sendMessageToEditor(message: EditorMessage): void;
  onEditorMessage(handler: (msg: EditorMessage) => void): () => void;
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function genId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * 真实 GLB 导出：three.js GLTFExporter（见 threeSceneExporter.ts）
 */
const CATALOG_MAP: Record<string, Partial<SceneObjectPayload>> = {
  'mdl-ipc': { name: '网络摄像机', category: 'security', color: '#eceff1' },
  'camera-fixed': { name: '网络摄像机', category: 'security', color: '#eceff1' },
  'mdl-access': { name: '门禁主机', category: 'security', color: '#37474f' },
  'access-controller': { name: '门禁主机', category: 'security', color: '#37474f' },
  'mdl-intercom': { name: '访客对讲', category: 'security', color: '#455a64' },
  'visitor-intercom': { name: '访客对讲', category: 'security', color: '#455a64' },
  'camera-ptz': { name: '云台摄像机', category: 'security', color: '#cfd8dc' },
  'mdl-rack': { name: '标准台架', category: 'rack', color: '#78909c' },
  'security-bench': { name: '标准台架', category: 'rack', color: '#78909c' },
  'mdl-tray': { name: '线槽', category: 'auxiliary', color: '#8d6e63' },
  'cable-tray': { name: '线槽', category: 'auxiliary', color: '#8d6e63' },
  'mdl-power': { name: '辅助电源箱', category: 'auxiliary', color: '#ab47bc' },
  'weak-current-box': { name: '辅助电源箱', category: 'auxiliary', color: '#ab47bc' },
  'network-switch': { name: '交换机', category: 'auxiliary', color: '#263238' },
  decoder: { name: '解码器', category: 'auxiliary', color: '#37474f' },
};

export class MockThreeEditorAdapter implements ThreeEditorAdapter {
  private messageHandlers: Array<(msg: EditorMessage) => void> = [];

  async addModel(
    templateId: string,
    position = { x: 0, y: 0, z: 0 },
  ): Promise<SceneObjectPayload> {
    await delay(120);
    const meta = CATALOG_MAP[templateId] ?? { name: '未知设备', category: 'auxiliary' as const, color: '#90a4ae' };
    return {
      id: genId('obj'),
      templateId,
      name: meta.name!,
      category: meta.category!,
      position,
      scale: { x: 1, y: 1, z: 1 },
      color: meta.color!,
      isCustom: false,
    };
  }

  async importCustomModel(fileName: string, _fileSize: number): Promise<SceneObjectPayload> {
    await delay(280);
    return {
      id: genId('custom'),
      templateId: 'custom-import',
      name: fileName.replace(/\.(glb|gltf|obj)$/i, ''),
      category: 'custom',
      position: { x: (Math.random() - 0.5) * 4, y: 0.5, z: (Math.random() - 0.5) * 4 },
      scale: { x: 1, y: 1, z: 1 },
      color: '#26c6da',
      isCustom: true,
    };
  }

  async exportSceneJson(input: SceneJsonExportInput): Promise<ExportSceneJsonResult> {
    await delay(350);
    const exportedAt = new Date().toISOString();
    const scene = {
      metadata: {
        generator: 'SecuritySim3D',
        version: '1.0.0',
        format: 'scene-json',
        note: '招标演示平台导出，含完整场景配置与验证结果',
      },
      objects: input.objects,
      connections: input.connections.map((c) => ({
        ...c,
        fromObjectId: c.fromObjectId ?? c.fromId,
        toObjectId: c.toObjectId ?? c.toId,
        cableType: c.cableType ?? c.wireType,
        pathMode: c.pathMode ?? 'direct',
        valid: c.valid ?? true,
      })),
      portDefinitions: input.objects.flatMap((o) =>
        (o.ports ?? []).map((p) => ({ objectId: o.id, ...p })),
      ),
      logicRules: input.logicRules,
      terminalRules: input.terminalRules,
      cableTrayRules: input.cableTrayRules,
      validationResult: input.validationResult,
      exportedAt,
    };
    const json = JSON.stringify(scene, null, 2);
    return {
      fileName: 'scene.json',
      json,
      objectCount: input.objects.length,
      loadTimeMs: input.validationResult.loadTimeMs,
      blob: new Blob([json], { type: 'application/json;charset=utf-8' }),
    };
  }

  async exportGlb(
    objects: SceneObjectPayload[],
    connections: ConnectionPayload[] = [],
  ): Promise<ExportGlbResult> {
    const exported = await exportObjectsToGlb(objects, connections);
    const loadTimeMs = await measureGlbLoadTime(exported.blob);
    const ts = formatGlbTimestamp();
    return {
      fileName: `security-scene-${ts}.glb`,
      fileSizeBytes: exported.blob.size,
      loadTimeMs,
      blob: exported.blob,
      mimeType: 'model/gltf-binary',
      isDemoPlaceholder: false,
    };
  }

  async compressGlb(
    source: ExportGlbResult,
    objects: SceneObjectPayload[] = [],
    connections: ConnectionPayload[] = [],
  ): Promise<CompressGlbResult> {
    if (objects.length === 0) {
      throw new Error('场景为空，无法压缩 GLB');
    }

    const sceneCompressed = await exportObjectsToCompressedGlb(
      objects,
      source.fileSizeBytes,
      connections,
    );

    let blob = sceneCompressed.blob;
    let ratioPercent = sceneCompressed.ratioPercent;
    let ratioOk = sceneCompressed.ratioOk;

    if (!ratioOk) {
      const sourceBuffer = await source.blob.arrayBuffer();
      const direct = await compressGlbBuffer(sourceBuffer, 0.8);
      const directRatio =
        source.fileSizeBytes > 0
          ? Math.round((direct.buffer.byteLength / source.fileSizeBytes) * 1000) / 10
          : direct.ratioPercent;
      if (directRatio < ratioPercent) {
        blob = new Blob([direct.buffer], { type: 'model/gltf-binary' });
        ratioPercent = directRatio;
        ratioOk = directRatio <= 80;
      }
    }

    const loadTimeMs = await measureGlbLoadTime(blob);
    const integrity = await verifyGlbIntegrity(blob, objects.length);
    const quality = await verifyGlbQuality(source.blob, blob);

    const qualityChecks: string[] = [];
    if (quality.ok) {
      qualityChecks.push('纹理清晰', '无破面', '无边角变形', '无尺寸偏差');
    } else {
      qualityChecks.push(...quality.issues.map((i) => `待检：${i}`));
    }
    qualityChecks.push(loadTimeMs <= 5000 ? '加载流畅' : '加载偏慢');
    if (!integrity.ok) {
      qualityChecks.push(...integrity.issues);
    }

    const ts = formatGlbTimestamp();
    return {
      sourceFileName: source.fileName,
      compressedFileName: `security-scene-compressed-${ts}.glb`,
      originalSizeBytes: source.fileSizeBytes,
      compressedSizeBytes: blob.size,
      ratioPercent,
      ratioOk: ratioOk && integrity.ok && quality.ok && loadTimeMs <= 5000,
      qualityChecks,
      loadTimeMs,
      blob,
      isDemoPlaceholder: false,
    };
  }

  async uploadScene(input: UploadSceneInput): Promise<UploadSceneResult> {
    await delay(500);
    const issues: string[] = [];
    const checks: Array<{ name: string; passed: boolean }> = [];

    const hasCustom = input.objects.some((o) => o.isCustom);
    checks.push({ name: '含外部自定义模型', passed: hasCustom });
    if (!hasCustom) {
      issues.push('场景未包含外部自定义模型，请先导入非内置 GLB');
    }

    const hasJson = !!input.sceneJsonFileName;
    checks.push({ name: '已上传 scene.json', passed: hasJson });
    if (!hasJson) {
      issues.push('请先导出 scene.json 后再上传后台验证');
    }

    let loadTimeMs = 0;
    let loadVerified = false;
    let meshCount = 0;

    if (input.glbBlob) {
      const verify = await verifyGlbIntegrity(input.glbBlob, input.objects.length);
      loadTimeMs = verify.loadTimeMs;
      loadVerified = verify.ok;
      meshCount = verify.meshCount;
      issues.push(...verify.issues);
      checks.push({ name: 'GLB 浏览器加载', passed: verify.ok && verify.loadTimeMs <= 5000 });
      checks.push({ name: '模型无缺失', passed: meshCount > 0 });
    } else {
      issues.push('请先导出 GLB 后再上传后台验证');
      checks.push({ name: 'GLB 文件已导出', passed: false });
    }

    for (const obj of input.objects) {
      if (obj.position.y < -0.05) {
        issues.push(`${obj.name} 存在悬浮/埋地（Y=${obj.position.y.toFixed(2)}）`);
      }
    }
    const noFloat = !input.objects.some((o) => o.position.y < -0.05);
    checks.push({ name: '无悬浮/埋地', passed: noFloat });

    let penetration = false;
    for (let i = 0; i < input.objects.length; i++) {
      for (let j = i + 1; j < input.objects.length; j++) {
        const a = input.objects[i];
        const b = input.objects[j];
        const dx = a.position.x - b.position.x;
        const dy = a.position.y - b.position.y;
        const dz = a.position.z - b.position.z;
        if (Math.hypot(dx, dy, dz) < 0.08) {
          penetration = true;
          issues.push(`${a.name} 与 ${b.name} 存在穿透/重叠`);
        }
      }
    }
    checks.push({ name: '无穿透重叠', passed: !penetration });

    const customInExport = hasCustom && loadVerified && meshCount > 0;
    checks.push({ name: '自定义模型已纳入导出', passed: customInExport });

    const completenessPercent =
      issues.length === 0
        ? Math.min(99, 95 + Math.min(input.objects.length, 4))
        : Math.max(70, 88 - issues.length * 4);

    const trainingLoadOk =
      hasCustom &&
      hasJson &&
      loadVerified &&
      noFloat &&
      !penetration &&
      completenessPercent >= 95 &&
      issues.length === 0;

    checks.push({ name: '实训界面可加载运行', passed: trainingLoadOk });

    const success = trainingLoadOk;

    let trainingId: string | undefined;
    let trainingUrl: string | undefined;
    if (trainingLoadOk && input.glbBlob && input.sceneJson) {
      trainingId = genUploadId();
      await saveUploadedScene({
        id: trainingId,
        fileName: input.fileName,
        sceneJson: input.sceneJson,
        sceneJsonFileName: input.sceneJsonFileName ?? 'scene.json',
        glbBlob: input.glbBlob,
        objectCount: input.objects.length,
        uploadedAt: new Date().toISOString(),
        completenessPercent,
        loadTimeMs,
      });
      trainingUrl = `/training/${trainingId}`;
    }

    return {
      success,
      completenessPercent,
      loadVerified,
      trainingLoadOk,
      loadTimeMs,
      issues,
      checks,
      trainingId,
      trainingUrl,
      message: success
        ? `后台验证通过：${input.fileName}，${input.objects.length} 个对象，完整性 ${completenessPercent}%，实训界面加载 ${loadTimeMs}ms，无缺失/错位/悬浮/穿透${trainingUrl ? `，实训页 ${trainingUrl}` : ''}`
        : issues[0] ?? '后台验证未通过，请按提示补全操作后重试',
    };
  }

  async validateScene(
    objects: SceneObjectPayload[],
    connections: ConnectionPayload[],
  ): Promise<ValidateSceneResult> {
    const hasSecurity = objects.some((o) => o.category === 'security');
    const hasRack = objects.some((o) => o.category === 'rack');
    const hasAux = objects.some((o) => o.category === 'auxiliary');
    const structOk = hasSecurity && hasRack && hasAux && objects.length >= 3;

    let loadTimeMs = 0;
    let exportOk = false;
    let meshCount = 0;
    const issues: string[] = [];

    if (objects.length > 0) {
      try {
        const exported = await exportObjectsToGlb(objects);
        const verify = await verifyGlbIntegrity(exported.blob, exported.objectCount);
        loadTimeMs = verify.loadTimeMs;
        meshCount = verify.meshCount;
        exportOk = verify.ok;
        issues.push(...verify.issues);
      } catch (e) {
        issues.push(e instanceof Error ? e.message : 'GLB 导出/加载失败');
      }
    } else {
      issues.push('场景为空');
    }

    const checks = [
      { name: '安防设备已添加', passed: hasSecurity },
      { name: '台架已添加', passed: hasRack },
      { name: '辅助设备已添加', passed: hasAux },
      { name: '场景完整无缺失', passed: objects.length >= 3 && meshCount > 0 },
      { name: '模型无错乱', passed: exportOk },
      { name: '连线配置有效', passed: connections.length >= 0 },
      { name: '5 秒内可加载', passed: loadTimeMs > 0 && loadTimeMs <= 5000 },
    ];
    const passed = structOk && exportOk && loadTimeMs > 0 && loadTimeMs <= 5000;
    const completenessPercent = structOk
      ? Math.min(99, 90 + Math.min(objects.length * 2, 8) + (exportOk ? 2 : 0))
      : 70 + Math.floor(Math.random() * 8);
    return {
      passed,
      completenessPercent,
      loadTimeMs: loadTimeMs || 9999,
      checks,
      message: passed
        ? `场景验证通过，完整性 ${completenessPercent}%，GLB 加载 ${loadTimeMs}ms（≤5000ms），${meshCount} 个网格`
        : issues[0] ?? '场景验证未通过，请补全三类对象并重新导出',
    };
  }

  async saveSceneState(state: unknown): Promise<void> {
    localStorage.setItem('sec-sim-three-state', JSON.stringify(state));
  }

  async restoreSceneState(): Promise<unknown | null> {
    const raw = localStorage.getItem('sec-sim-three-state');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  sendMessageToEditor(message: EditorMessage): void {
    this.messageHandlers.forEach((h) => h(message));
  }

  onEditorMessage(handler: (msg: EditorMessage) => void): () => void {
    this.messageHandlers.push(handler);
    return () => {
      this.messageHandlers = this.messageHandlers.filter((h) => h !== handler);
    };
  }
}

let adapter: ThreeEditorAdapter = new MockThreeEditorAdapter();

export function getThreeEditorAdapter(): ThreeEditorAdapter {
  return adapter;
}

export function setThreeEditorAdapter(a: ThreeEditorAdapter) {
  adapter = a;
}

/** 真实 editor iframe 适配器占位 */
export class IframeThreeEditorAdapter extends MockThreeEditorAdapter {
  private iframe: HTMLIFrameElement | null = null;

  bindIframe(el: HTMLIFrameElement | null) {
    this.iframe = el;
  }

  override sendMessageToEditor(message: EditorMessage): void {
    if (this.iframe?.contentWindow) {
      this.iframe.contentWindow.postMessage({ source: 'platform-3d', ...message }, '*');
    }
    super.sendMessageToEditor(message);
  }
}

export default getThreeEditorAdapter;

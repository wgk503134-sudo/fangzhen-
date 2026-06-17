/** 解析并校验 3D 编辑器导出的 scene.json（兼容 sceneObjects 旧字段） */

export interface ParsedSceneJson {
  objects: Array<Record<string, unknown>>;
  connections: Array<Record<string, unknown>>;
  logicRules?: unknown[];
  terminalRules?: unknown[];
  cableTrayRules?: unknown[];
  portDefinitions?: Array<Record<string, unknown>>;
  metadata?: Record<string, unknown>;
}

export type SceneJsonParseResult =
  | { ok: true; data: ParsedSceneJson }
  | { ok: false; message: string };

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function asObjectList(value: unknown): Array<Record<string, unknown>> | null {
  if (!Array.isArray(value)) return null;
  return value.filter((item) => item && typeof item === 'object') as Array<Record<string, unknown>>;
}

function detectWrongFileType(root: Record<string, unknown>): string | null {
  if (root.meta && typeof root.meta === 'object') {
    return '这是报告中心导出的验收报告 JSON，不是 3D scene.json。请在 3D 编辑器顶栏点击「scene.json」导出';
  }
  if (root.sceneObjects && !root.objects) {
    return null;
  }
  if (root.metadata && typeof root.metadata === 'object') {
    const format = (root.metadata as { format?: string }).format;
    if (format && format !== 'scene-json') {
      return `文件 metadata.format=${format}，不是 scene-json 场景文件`;
    }
  }
  return null;
}

export function parseSceneJsonText(text: string): SceneJsonParseResult {
  const trimmed = stripBom(text).trim();
  if (!trimmed) {
    return { ok: false, message: '文件为空，请选择有效的 scene.json' };
  }

  let root: Record<string, unknown>;
  try {
    root = JSON.parse(trimmed) as Record<string, unknown>;
  } catch (e) {
    const detail = e instanceof Error ? e.message : 'JSON 格式错误';
    return { ok: false, message: `JSON 解析失败：${detail}` };
  }

  if (!root || typeof root !== 'object' || Array.isArray(root)) {
    return { ok: false, message: 'scene.json 根节点必须是对象' };
  }

  const wrongType = detectWrongFileType(root);
  if (wrongType) {
    return { ok: false, message: wrongType };
  }

  const objects = asObjectList(root.objects ?? root.sceneObjects);
  if (!objects?.length) {
    return {
      ok: false,
      message:
        'scene.json 中未找到 objects / sceneObjects 设备列表，或列表为空。请先添加设备再导出，或确认选对了 security-scene-*.json 文件',
    };
  }

  const connections = asObjectList(root.connections) ?? [];

  return {
    ok: true,
    data: {
      objects,
      connections,
      logicRules: Array.isArray(root.logicRules) ? root.logicRules : undefined,
      terminalRules: Array.isArray(root.terminalRules) ? root.terminalRules : undefined,
      cableTrayRules: Array.isArray(root.cableTrayRules) ? root.cableTrayRules : undefined,
      portDefinitions: asObjectList(root.portDefinitions) ?? undefined,
      metadata:
        root.metadata && typeof root.metadata === 'object'
          ? (root.metadata as Record<string, unknown>)
          : undefined,
    },
  };
}

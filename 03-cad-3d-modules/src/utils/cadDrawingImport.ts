import type { CadElement, CadLayer } from '@/stores/cad';

export interface ParsedCadDrawingJson {
  elements: CadElement[];
  layers: CadLayer[];
  logicRules?: unknown[];
  defaultConnectionType?: string;
  defaultPathMode?: 'direct' | 'tray';
  metadata?: Record<string, unknown>;
}

export type CadDrawingParseResult =
  | { ok: true; data: ParsedCadDrawingJson }
  | { ok: false; message: string };

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

export function parseCadDrawingJsonText(text: string): CadDrawingParseResult {
  const trimmed = stripBom(text).trim();
  if (!trimmed) {
    return { ok: false, message: '文件为空，请选择有效的 cad-drawing.json' };
  }

  let root: Record<string, unknown>;
  try {
    root = JSON.parse(trimmed) as Record<string, unknown>;
  } catch (e) {
    const detail = e instanceof Error ? e.message : 'JSON 格式错误';
    return { ok: false, message: `JSON 解析失败：${detail}` };
  }

  if (!root || typeof root !== 'object' || Array.isArray(root)) {
    return { ok: false, message: 'cad-drawing.json 根节点必须是对象' };
  }

  const meta = root.metadata as { format?: string } | undefined;
  if (meta?.format && meta.format !== 'cad-drawing-json') {
    return { ok: false, message: `metadata.format=${meta.format}，不是 CAD 图纸 JSON` };
  }

  if (!Array.isArray(root.elements) || root.elements.length === 0) {
    return {
      ok: false,
      message: '图纸 JSON 中 elements 为空。请先绘制图元并导出 cad-drawing.json',
    };
  }

  const layers = Array.isArray(root.layers) ? (root.layers as CadLayer[]) : [];

  return {
    ok: true,
    data: {
      elements: root.elements as CadElement[],
      layers,
      logicRules: Array.isArray(root.logicRules) ? root.logicRules : undefined,
      defaultConnectionType: root.defaultConnectionType as string | undefined,
      defaultPathMode: root.defaultPathMode as 'direct' | 'tray' | undefined,
      metadata: meta,
    },
  };
}

import type { CadDeviceTemplate } from '@/data/cadDevices';

export interface ToolLogicRule {
  id: string;
  name: string;
  wireType: string;
  behavior: string;
  enabled: boolean;
}

/** 可识别的场景工具模型（3D 导入 GLB / CAD 放置图例共用 deviceType；无额外端子/触点） */
export interface ToolModelDefinition {
  id: string;
  deviceType: string;
  name: string;
  /** 文件名 / 路径关键词（不区分大小写） */
  filePatterns: RegExp[];
  category: 'tool';
  color: string;
  description: string;
  logicRules: ToolLogicRule[];
  cadTemplate: CadDeviceTemplate;
}

export const TOOL_MODEL_CATALOG: ToolModelDefinition[] = [
  {
    id: 'tool-screwdriver',
    deviceType: 'TOOL_SCREWDRIVER',
    name: '螺丝刀',
    filePatterns: [/screwdriver/i, /螺丝刀/],
    category: 'tool',
    color: '#ffb74d',
    description: '十字/一字螺丝刀演示模型',
    logicRules: [
      {
        id: 'logic-tool-screwdriver',
        name: '螺丝刀工具仿真',
        wireType: 'control',
        behavior: '拧紧/松开螺栓力矩与角度仿真',
        enabled: true,
      },
    ],
    cadTemplate: {
      id: 'dev-tool-screwdriver',
      name: '螺丝刀（工具）',
      category: '施工工具',
      type: 'TOOL_SCREWDRIVER',
      photoColor: '#ffb74d',
      imageUrl: '/images/devices/light.svg',
      legendStyle: 'light',
      allowedConnections: ['control'],
      legendLabel: 'T 形符号（螺丝刀图例）',
    },
  },
  {
    id: 'tool-wrench',
    deviceType: 'TOOL_WRENCH',
    name: '扳手',
    filePatterns: [/wrench/i, /lug.?wrench/i, /扳手/],
    category: 'tool',
    color: '#90a4ae',
    description: '开口/梅花扳手演示模型',
    logicRules: [
      {
        id: 'logic-tool-wrench',
        name: '扳手工具仿真',
        wireType: 'control',
        behavior: '紧固件扭矩与夹持状态仿真',
        enabled: true,
      },
    ],
    cadTemplate: {
      id: 'dev-tool-wrench',
      name: '扳手（工具）',
      category: '施工工具',
      type: 'TOOL_WRENCH',
      photoColor: '#90a4ae',
      imageUrl: '/images/devices/light.svg',
      legendStyle: 'light',
      allowedConnections: ['control'],
      legendLabel: 'L 形符号（扳手图例）',
    },
  },
];

export const TOOL_DEVICE_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  TOOL_MODEL_CATALOG.map((t) => [t.deviceType, t.name]),
);

export interface SceneToolObjectLike {
  manifestId?: string;
  deviceType?: string;
  recognizedToolId?: string;
}

export function findToolById(id: string): ToolModelDefinition | undefined {
  return TOOL_MODEL_CATALOG.find((t) => t.id === id);
}

export function findToolByDeviceType(deviceType: string): ToolModelDefinition | undefined {
  return TOOL_MODEL_CATALOG.find((t) => t.deviceType === deviceType);
}

export function isToolDeviceType(deviceType: string): boolean {
  return TOOL_DEVICE_TYPE_LABELS[deviceType] !== undefined;
}

/** 场景中的工具对象（不含端子，连线走模型本体） */
export function isSceneToolObject(obj: SceneToolObjectLike | null | undefined): boolean {
  if (!obj) return false;
  if (obj.recognizedToolId) return true;
  if (obj.deviceType && isToolDeviceType(obj.deviceType)) return true;
  if (obj.manifestId?.startsWith('tool-')) return true;
  return false;
}

/** 内置演示 GLB（相对 public 目录，dev/build 可通过 /models/samples/ 访问） */
export const TOOL_SAMPLE_GLB_FILES = [
  { id: 'tool-screwdriver', fileName: 'tool-screwdriver.glb', name: '螺丝刀' },
  { id: 'tool-wrench', fileName: 'tool-wrench.glb', name: '扳手' },
] as const;

export function getToolSamplePublicPath(fileName: string): string {
  return `/models/samples/${fileName}`;
}

/** 根据 GLB/GLTF 文件名识别工具类型 */
export function recognizeToolFromFileName(fileName: string): ToolModelDefinition | null {
  const base = fileName.replace(/\.(glb|gltf)$/i, '');
  for (const tool of TOOL_MODEL_CATALOG) {
    if (tool.filePatterns.some((re) => re.test(base) || re.test(fileName))) {
      return tool;
    }
  }
  return null;
}

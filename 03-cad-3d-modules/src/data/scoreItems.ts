/** 评分子项 */

export interface ScoreSubItem {

  id: string;

  title: string;

  description: string;

  points: number;

}



/** 四大评分模块 */

export interface ScoreModule {

  id: string;

  name: string;

  route: string;

  totalPoints: number;

  description: string;

  items: ScoreSubItem[];

}



/** 平台导航项（含非计分页） */

export interface NavItem {

  path: string;

  name: string;

  icon: string;

  /** 是否计入 30 分评分 */

  scored: boolean;

}



export const TOTAL_SCORE = 30;



/** 当前阶段是否已实现可现场演示 */

export const MODULE_DEMO_READY: Record<string, boolean> = {

  'three-editor': true,

  'cad-editor': true,

  network: true,

  'digital-twin': true,

};



/** 可演示模块的得分上限 */

export function getDemoAvailableMaxScore(): number {

  return SCORE_MODULES.filter((m) => MODULE_DEMO_READY[m.id]).reduce(

    (sum, m) => sum + m.totalPoints,

    0,

  );

}



export const SCORE_MODULES: ScoreModule[] = [

  {

    id: 'three-editor',

    name: '3D 编辑器',

    route: '/three-editor',

    totalPoints: 8,

    description: '仿真场景搭建、模型压缩、连线逻辑与场景扩充导出',

    items: [

      {

        id: '3d-scene-build-export',

        title: '仿真场景搭建与导出',

        description: '仿真场景搭建与导出',

        points: 2,

      },

      {

        id: '3d-model-compress',

        title: '场景模型压缩',

        description: '场景模型压缩',

        points: 2,

      },

      {

        id: '3d-logic-wiring',

        title: '设备仿真及连线逻辑灵活配置',

        description: '设备仿真及连线逻辑灵活配置',

        points: 2,

      },

      {

        id: '3d-custom-import-upload',

        title: '仿真场景自由扩充及导出验证',

        description: '仿真场景自由扩充及导出验证',

        points: 2,

      },

    ],

  },

  {

    id: 'cad-editor',

    name: 'CAD 工程图纸',

    route: '/cad-editor',

    totalPoints: 7,

    description: '离线私有化部署、工程图纸绘制、设备库与图例连线规则',

    items: [

      {

        id: 'cad-offline-deploy',

        title: '离线私有化部署验证',

        description: '离线私有化部署验证',

        points: 1,

      },

      {

        id: 'cad-drawing-export',

        title: 'CAD 工程图纸绘制功能',

        description: 'CAD 工程图纸绘制功能',

        points: 2,

      },

      {

        id: 'cad-device-library',

        title: '设备库展示',

        description: '设备库展示',

        points: 2,

      },

      {

        id: 'cad-symbol-rules',

        title: '设备图例转换与连线规则校验',

        description: '设备图例转换与连线规则校验',

        points: 2,

      },

    ],

  },

  {

    id: 'network',

    name: '虚实结合组网',

    route: '/network',

    totalPoints: 7,

    description: '同交换机同网段下的逻辑隔离、公网通信、稳定性与设备独占',

    items: [

      {

        id: 'net-topology-isolation',

        title: '组网方案演示与 6 组设备逻辑隔离',

        description: '组网方案演示与 6 组设备逻辑隔离',

        points: 2,

      },

      {

        id: 'net-public-private-communication',

        title: '公网与内网通信验证',

        description: '公网与内网通信验证',

        points: 2,

      },

      {

        id: 'net-stability-recovery',

        title: '组网稳定性测试与断连恢复',

        description: '组网稳定性测试与断连恢复',

        points: 2,

      },

      {

        id: 'net-exclusive-permission',

        title: '实训设备分组隔离及独占使用演示',

        description: '实训设备分组隔离及独占使用演示',

        points: 1,

      },

    ],

  },

  {

    id: 'digital-twin',

    name: '数字孪生',

    route: '/digital-twin',

    totalPoints: 8,

    description: '电视墙、网络键盘、报警上墙与核心操控功能',

    items: [

      {

        id: 'twin-video-wall-keyboard',

        title: '电视墙、网络键盘及相关设备操作演示',

        description: '电视墙、网络键盘及相关设备操作演示',

        points: 1,

      },

      {

        id: 'twin-alarm-wall-record',

        title: '报警上墙与报警记录检索',

        description: '报警上墙与报警记录检索',

        points: 3,

      },

      {

        id: 'twin-core-control',

        title: '电视墙与网络键盘核心操控功能',

        description: '电视墙与网络键盘核心操控功能',

        points: 4,

      },

    ],

  },

];



export const NAV_ITEMS: NavItem[] = [

  { path: '/dashboard', name: '总览中心', icon: 'Odometer', scored: false },

  { path: '/three-editor', name: '3D 编辑器', icon: 'Box', scored: true },

  { path: '/cad-editor', name: 'CAD 图纸', icon: 'EditPen', scored: true },

  { path: '/network', name: '虚实组网', icon: 'Connection', scored: true },

  { path: '/digital-twin', name: '数字孪生', icon: 'Monitor', scored: true },

  { path: '/report', name: '报告中心', icon: 'Document', scored: false },

];



/** 所有评分子项 ID 列表 */

export function getAllScoreItemIds(): string[] {

  return SCORE_MODULES.flatMap((m) => m.items.map((i) => i.id));

}



/** 根据 ID 查找子项及所属模块 */

export function findScoreItem(itemId: string) {

  for (const mod of SCORE_MODULES) {

    const item = mod.items.find((i) => i.id === itemId);

    if (item) return { module: mod, item };

  }

  return null;

}



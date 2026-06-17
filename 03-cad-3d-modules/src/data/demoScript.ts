/** 现场演示脚本、讲解口径与检查清单 */

export const DEMO_FLOW_ROUTES = [
  '/dashboard',
  '/three-editor',
  '/cad-editor',
  '/network',
  '/digital-twin',
  '/report',
] as const;

export interface ModuleDemoGuide {
  moduleId: string;
  steps: string[];
  talkingPoints: string;
  nextHint: string;
}

export const MODULE_DEMO_GUIDES: Record<string, ModuleDemoGuide> = {
  'three-editor': {
    moduleId: 'three-editor',
    steps: [
      '搭建安防仿真场景并添加设备对象',
      '导出 scene.json 与 GLB 文件',
      '执行模型压缩并查看压缩比（≤80%）',
      '配置设备连线与逻辑规则',
      '导入自定义模型并上传验证完整性',
    ],
    talkingPoints:
      '本模块展示 3D 安防仿真场景搭建、模型压缩、灵活连线逻辑与场景扩充导出；真实环境可对接 Blender CLI、glTF-Transform 与 GLTFExporter。',
    nextHint: '完成 4 项评分后进入 CAD 工程图纸模块',
  },
  'cad-editor': {
    moduleId: 'cad-editor',
    steps: [
      '执行离线私有化部署自检',
      '使用直线、矩形、标注绘制工程图',
      '从设备库拖拽添加安防设备',
      '验证图例转换与连线规则',
      '导出 PDF 工程图纸',
    ],
    talkingPoints:
      'CAD 模块支持离线私有化部署验证、工程图绘制、标准设备库与图例连线规则；后续可扩展真实 PDF/DXF/DWG 导出。',
    nextHint: '完成 4 项评分后进入虚实结合组网模块',
  },
  network: {
    moduleId: 'network',
    steps: [
      '展示 6 组设备逻辑隔离拓扑',
      '执行公网与内网通信验证测试',
      '运行稳定性测试与断连恢复',
      '演示实训设备分组独占与权限隔离',
      '导出组网测试记录 JSON',
    ],
    talkingPoints:
      '组网模块在同交换机同网段下实现逻辑隔离、公网通信、稳定性恢复与设备独占；真实环境可接 WireGuard、ping/tcping 与 RTSP 探测。',
    nextHint: '完成 4 项评分后进入数字孪生模块',
  },
  'digital-twin': {
    moduleId: 'digital-twin',
    steps: [
      '两路摄像机上墙并使用虚拟网络键盘操控',
      '触发移动侦测报警并自动上墙高亮',
      '解除报警并检索历史报警记录',
      '切换分屏、画面漫游、预置点巡航',
      '录制并回放云台轨迹',
    ],
    talkingPoints:
      '数字孪生展示 4×3 电视墙、网络键盘、报警上墙与核心操控；真实环境可接 RTSP/WebRTC、ONVIF、解码器上墙与报警订阅。',
    nextHint: '完成 3 项评分后进入报告中心生成验收报告',
  },
  report: {
    moduleId: 'report',
    steps: [
      '查看评委验收视图核对四大模块得分',
      '确认导出文件、测试记录与报警证据',
      '导出 Markdown / JSON 完整验收报告',
      '向评委展示风险说明与真实接入路径',
    ],
    talkingPoints:
      '报告中心汇总全部操作证据与评分完成状态，支持离线导出 Markdown/JSON，便于评委现场验收与归档。',
    nextHint: '演示结束，可返回总览或清空数据重新演示',
  },
};

export const STANDARD_DEMO_8MIN = [
  { time: '0:00', action: 'Dashboard 总览', detail: '说明平台定位、30 分结构与 adapter 预留' },
  { time: '0:30', action: '3D 编辑器', detail: '场景搭建 + 导出 + 压缩（约 2 分钟）' },
  { time: '2:30', action: 'CAD 图纸', detail: '离线自检 + 绘制 + 设备库 + PDF 导出（约 2 分钟）' },
  { time: '4:30', action: '虚实组网', detail: '隔离拓扑 + 2 项关键测试（约 1.5 分钟）' },
  { time: '6:00', action: '数字孪生', detail: '上墙键盘 + 报警上墙（约 1.5 分钟）' },
  { time: '7:30', action: '报告中心', detail: '展示得分与导出验收报告（约 0.5 分钟）' },
];

export const FULL_DEMO_12MIN = [
  { time: '0:00', action: 'Dashboard + 演示模式', detail: '进入演示模式，展示控制台与检查清单' },
  { time: '0:45', action: '3D 编辑器（完整）', detail: '四项评分全部完成，展示压缩比与上传验证' },
  { time: '3:30', action: 'CAD 图纸（完整）', detail: '离线部署 + 绘制 + 图例规则 + PDF' },
  { time: '6:00', action: '虚实组网（完整）', detail: '四项测试 + 导出测试记录' },
  { time: '8:30', action: '数字孪生（完整）', detail: '三项评分：键盘、报警、核心操控与轨迹回放' },
  { time: '11:00', action: '报告中心', detail: '评委验收视图 + 风险说明 + 双格式导出' },
  { time: '11:45', action: 'Dashboard 收尾', detail: '确认 30/30，回答评委追问' },
];

export const JUDGE_QA = [
  {
    q: '是否依赖公网？能否离线部署？',
    a: '平台为纯前端离线部署，npm run build 后 dist 目录即可内网托管；CAD 模块提供离线私有化部署自检；真实设备能力通过 adapter 层按需接入。',
  },
  {
    q: '视频和摄像机控制是真实的吗？',
    a: '当前为 Mock 演示闭环，同步延迟与上墙反馈已模拟；videoWallAdapter 与 deviceControlAdapter 已预留 ONVIF、RTSP/WebRTC、解码器上墙等接口。',
  },
  {
    q: '3D 导出的 GLB 是否真实？',
    a: '演示版为占位 GLB，用于验收导出流程与压缩比指标；threeEditorAdapter 注释中预留 Blender CLI、glTF-Transform、GLTFExporter 接入路径。',
  },
  {
    q: '组网测试是否真实 ping？',
    a: '当前 Mock 网络适配器模拟 6 组逻辑隔离与稳定性指标；networkAdapter 可替换为 wg show、ping、tcping 真实探测。',
  },
  {
    q: '评分项如何判定完成？',
    a: '各模块 store 在关键操作后自动调用 completeScoreItem，Dashboard 与报告中心实时同步；所有操作写入日志与证据记录并 localStorage 持久化。',
  },
  {
    q: '数据刷新后会丢失吗？',
    a: '不会。评分、日志、各模块业务数据均持久化到 localStorage，刷新后可恢复演示进度。',
  },
];

export const PRE_DEMO_CHECKLIST = [
  '已执行 npm run build，dist 可离线访问',
  '浏览器 localStorage 可用（或使用全新环境演示）',
  '大屏分辨率 ≥ 1920×1080，缩放 100%',
  '关闭无关浏览器标签，避免干扰',
  '准备备用：清空演示数据后可重新跑 30 分',
  '报告中心 Markdown/JSON 导出路径已确认可下载',
  '熟悉 8 分钟标准流程与模块切换顺序',
];

export const MODULE_STATE_LABELS: Record<string, string> = {
  not_started: '未开始',
  in_progress: '进行中',
  completed: '已完成',
  evidence_generated: '已生成证据',
};

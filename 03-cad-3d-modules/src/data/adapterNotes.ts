/** 风险与后续真实接入说明 — 报告中心 / Markdown 报告共用 */

export interface AdapterNoteSection {
  module: string;
  moduleId: string;
  points: string[];
}

export const ADAPTER_INTEGRATION_NOTES: AdapterNoteSection[] = [
  {
    module: '3D 编辑器',
    moduleId: 'three-editor',
    points: [
      '可接 Blender CLI 批量导出 glTF/GLB',
      '可接 glTF-Transform 进行 Draco/Meshopt 压缩与校验',
      '已接入 three.js GLTFExporter 真实场景 GLB 导出与 glTF-Transform 压缩',
      '上传验证写入 IndexedDB，实训页 /training/:id 可加载已上传场景',
      '后台 API 可替换 MockThreeEditorAdapter.uploadScene 持久化逻辑',
    ],
  },
  {
    module: 'CAD 工程图纸',
    moduleId: 'cad-editor',
    points: [
      '可接真实 PDF 矢量导出（jsPDF / pdfkit / 服务端渲染）',
      '可扩展 DXF/DWG 读写（dxf-writer、LibreDWG 等）',
      '设备库可对接企业标准图例库',
      '当前 Canvas 绘制 + Mock PDF 用于离线演示',
    ],
  },
  {
    module: '虚实结合组网',
    moduleId: 'network',
    points: [
      '可接 wg show / wg-quick 读取 WireGuard 隧道状态',
      '可接 ping、tcping、iperf 真实连通性探测',
      '可接 RTSP/ONVIF 探测验证摄像头可达性',
      '当前 Mock 网络适配器模拟 6 组逻辑隔离与稳定性测试',
    ],
  },
  {
    module: '数字孪生',
    moduleId: 'digital-twin',
    points: [
      '可接 RTSP/WebRTC/HLS 视频预览流',
      '可接 ONVIF PTZ、预置点、变倍聚焦控制',
      '可接网络键盘 SDK 或串口/网络协议',
      '可接解码器上墙接口与摄像机报警事件订阅',
      '当前虚拟电视墙 + Mock adapter 完成操控闭环演示',
    ],
  },
];

export const PLATFORM_MODE = {
  demoMode: true,
  adapterMode: 'mock-first-real-adapter-ready' as const,
  buildStatus: 'passed' as const,
};

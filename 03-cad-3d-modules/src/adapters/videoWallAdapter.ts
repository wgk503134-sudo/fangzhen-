/**
 * 电视墙适配器 — 后续可接：
 * - 解码器上墙接口（海康/大华解码器 SDK）
 * - RTSP/WebRTC/HLS 视频流绑定窗口
 * - 硬件电视墙矩阵控制协议
 */

export type WallLayoutMode = 'grid-12' | 'split-1' | 'split-2' | 'split-6';

export interface WallCellStatus {
  cellId: number;
  cameraId: string | null;
  alarmActive: boolean;
  syncLatencyMs: number;
}

export interface BindCameraResult {
  cellId: number;
  cameraId: string;
  syncLatencyMs: number;
  message: string;
}

export interface LayoutSwitchResult {
  layout: WallLayoutMode;
  activeCells: number[];
  message: string;
}

export interface RoamResult {
  fromCellId: number;
  toCellId: number;
  cameraId: string;
  syncLatencyMs: number;
  message: string;
}

export interface AlarmWallResult {
  cellId: number;
  cameraId: string;
  alarmId: string;
  responseMs: number;
  message: string;
}

export interface CruiseResult {
  running: boolean;
  intervalSec: number;
  currentPresetIndex: number;
  message: string;
}

export interface VideoWallAdapter {
  bindCameraToWall(cellId: number, cameraId: string): Promise<BindCameraResult>;
  switchLayout(layout: WallLayoutMode): Promise<LayoutSwitchResult>;
  roamWindow(fromCellId: number, toCellId: number): Promise<RoamResult>;
  triggerAlarmWall(cameraId: string, alarmId: string): Promise<AlarmWallResult>;
  clearAlarmWall(cellId: number): Promise<{ message: string }>;
  startCruise(intervalSec: number, presetIds: string[]): Promise<CruiseResult>;
  stopCruise(): Promise<CruiseResult>;
  queryWallStatus(): Promise<{ layout: WallLayoutMode; cells: WallCellStatus[] }>;
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function mockLatency() {
  return 45 + Math.floor(Math.random() * 130);
}

export class MockVideoWallAdapter implements VideoWallAdapter {
  async bindCameraToWall(cellId: number, cameraId: string): Promise<BindCameraResult> {
    await delay(80);
    const syncLatencyMs = mockLatency();
    return {
      cellId,
      cameraId,
      syncLatencyMs,
      message: `摄像机 ${cameraId} 已绑定窗口 ${cellId + 1}，同步延迟 ${syncLatencyMs}ms`,
    };
  }

  async switchLayout(layout: WallLayoutMode): Promise<LayoutSwitchResult> {
    await delay(60);
    const activeCells =
      layout === 'split-1' ? [0] : layout === 'split-2' ? [0, 1] : layout === 'split-6' ? [0, 1, 2, 3, 4, 5] : [];
    return {
      layout,
      activeCells,
      message: `电视墙切换为 ${layout} 布局`,
    };
  }

  async roamWindow(fromCellId: number, toCellId: number): Promise<RoamResult> {
    await delay(100);
    return {
      fromCellId,
      toCellId,
      cameraId: 'roam',
      syncLatencyMs: mockLatency(),
      message: `画面从窗口 ${fromCellId + 1} 漫游至窗口 ${toCellId + 1}`,
    };
  }

  async triggerAlarmWall(cameraId: string, alarmId: string): Promise<AlarmWallResult> {
    await delay(120);
    const responseMs = 80 + Math.floor(Math.random() * 100);
    return {
      cellId: 0,
      cameraId,
      alarmId,
      responseMs,
      message: `报警 ${alarmId} 已自动上墙，响应 ${responseMs}ms`,
    };
  }

  async clearAlarmWall(cellId: number): Promise<{ message: string }> {
    await delay(50);
    return { message: `窗口 ${cellId + 1} 报警状态已复位` };
  }

  async startCruise(intervalSec: number, presetIds: string[]): Promise<CruiseResult> {
    await delay(80);
    return {
      running: true,
      intervalSec,
      currentPresetIndex: 0,
      message: `预置点巡航已启动，间隔 ${intervalSec}s，共 ${presetIds.length} 个预置点`,
    };
  }

  async stopCruise(): Promise<CruiseResult> {
    await delay(40);
    return { running: false, intervalSec: 0, currentPresetIndex: 0, message: '巡航已停止' };
  }

  async queryWallStatus(): Promise<{ layout: WallLayoutMode; cells: WallCellStatus[] }> {
    return { layout: 'grid-12', cells: [] };
  }
}

let adapter: VideoWallAdapter = new MockVideoWallAdapter();

export function getVideoWallAdapter(): VideoWallAdapter {
  return adapter;
}

export function setVideoWallAdapter(a: VideoWallAdapter) {
  adapter = a;
}

export default getVideoWallAdapter;

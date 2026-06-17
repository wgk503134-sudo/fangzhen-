/**
 * 设备控制适配器 — 后续可接：
 * - ONVIF 摄像机 PTZ / 预置点 / 变倍聚焦
 * - 网络键盘 SDK 或串口/网络协议
 * - 摄像机报警事件订阅（移动侦测等）
 */

export type PtzDirection = 'up' | 'down' | 'left' | 'right' | 'stop';

export interface PtzMoveResult {
  direction: PtzDirection;
  syncLatencyMs: number;
  message: string;
}

export interface ZoomFocusResult {
  action: 'zoom-in' | 'zoom-out' | 'focus-near' | 'focus-far';
  syncLatencyMs: number;
  message: string;
}

export interface PresetResult {
  presetId: string;
  presetName: string;
  message: string;
}

export interface TrackPoint {
  x: number;
  y: number;
  zoom: number;
  t: number;
}

export interface TrackRecordResult {
  trackId: string;
  pointCount: number;
  message: string;
}

export interface TrackReplayResult {
  trackId: string;
  steps: Array<{ step: number; action: string; t: number }>;
  completed: boolean;
  message: string;
}

export interface DeviceControlAdapter {
  ptzMove(cameraId: string, direction: PtzDirection): Promise<PtzMoveResult>;
  zoom(cameraId: string, action: 'zoom-in' | 'zoom-out'): Promise<ZoomFocusResult>;
  focus(cameraId: string, action: 'focus-near' | 'focus-far'): Promise<ZoomFocusResult>;
  setPreset(cameraId: string, presetName: string): Promise<PresetResult>;
  gotoPreset(cameraId: string, presetId: string): Promise<PresetResult>;
  startTrackRecord(cameraId: string): Promise<{ message: string }>;
  stopTrackRecord(cameraId: string, points: TrackPoint[]): Promise<TrackRecordResult>;
  replayTrack(trackId: string, points: TrackPoint[]): Promise<TrackReplayResult>;
  queryKeyboardStatus(): Promise<{ connected: boolean; lastAction: string }>;
}

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function mockLatency() {
  return 50 + Math.floor(Math.random() * 120);
}

export class MockDeviceControlAdapter implements DeviceControlAdapter {
  async ptzMove(cameraId: string, direction: PtzDirection): Promise<PtzMoveResult> {
    await delay(60);
    const syncLatencyMs = mockLatency();
    return {
      direction,
      syncLatencyMs,
      message: `${cameraId} 云台 ${direction}，延迟 ${syncLatencyMs}ms`,
    };
  }

  async zoom(cameraId: string, action: 'zoom-in' | 'zoom-out'): Promise<ZoomFocusResult> {
    await delay(50);
    return { action, syncLatencyMs: mockLatency(), message: `${cameraId} ${action}` };
  }

  async focus(cameraId: string, action: 'focus-near' | 'focus-far'): Promise<ZoomFocusResult> {
    await delay(50);
    return { action, syncLatencyMs: mockLatency(), message: `${cameraId} ${action}` };
  }

  async setPreset(cameraId: string, presetName: string): Promise<PresetResult> {
    await delay(80);
    const presetId = `preset-${Date.now().toString(36)}`;
    return { presetId, presetName, message: `${cameraId} 预置点「${presetName}」已保存` };
  }

  async gotoPreset(cameraId: string, presetId: string): Promise<PresetResult> {
    await delay(70);
    return { presetId, presetName: presetId, message: `${cameraId} 跳转预置点 ${presetId}` };
  }

  async startTrackRecord(cameraId: string): Promise<{ message: string }> {
    await delay(40);
    return { message: `${cameraId} 轨迹录制已开始` };
  }

  async stopTrackRecord(cameraId: string, points: TrackPoint[]): Promise<TrackRecordResult> {
    await delay(100);
    return {
      trackId: `track-${Date.now().toString(36)}`,
      pointCount: points.length,
      message: `${cameraId} 轨迹已保存，共 ${points.length} 个点位`,
    };
  }

  async replayTrack(trackId: string, points: TrackPoint[]): Promise<TrackReplayResult> {
    await delay(200);
    const steps = points.map((p, i) => ({
      step: i + 1,
      action: `PTZ(${p.x},${p.y}) zoom=${p.zoom.toFixed(1)}`,
      t: p.t,
    }));
    return {
      trackId,
      steps,
      completed: true,
      message: `轨迹 ${trackId} 回放完成，共 ${steps.length} 步`,
    };
  }

  async queryKeyboardStatus(): Promise<{ connected: boolean; lastAction: string }> {
    return { connected: true, lastAction: 'mock-keyboard-ready' };
  }
}

let adapter: DeviceControlAdapter = new MockDeviceControlAdapter();

export function getDeviceControlAdapter(): DeviceControlAdapter {
  return adapter;
}

export function setDeviceControlAdapter(a: DeviceControlAdapter) {
  adapter = a;
}

export default getDeviceControlAdapter;

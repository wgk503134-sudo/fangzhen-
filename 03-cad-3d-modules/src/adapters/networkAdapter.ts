/** 真实能力预留接口 — 第一阶段由 mockNetworkAdapter 实现 */

export interface PingResult {
  host: string;
  reachable: boolean;
  rttMs: number;
  packetLoss: number;
}

export interface WgPeer {
  publicKey: string;
  endpoint: string;
  allowedIps: string;
  latestHandshake: string;
  transferRx: string;
  transferTx: string;
}

export interface WgStatus {
  interface: string;
  publicKey: string;
  listeningPort: number;
  peers: WgPeer[];
}

export interface PortProbeResult {
  host: string;
  port: number;
  open: boolean;
  latencyMs: number;
}

export interface IsolationTestResult {
  groupA: string;
  groupB: string;
  isolated: boolean;
  pingAttempts: number;
  successCount: number;
  detail: string;
}

export interface ControlTestResult {
  success: boolean;
  commandId: string;
  path: string;
  latencyMs: number;
  message: string;
}

export interface UploadTestResult {
  totalAttempts: number;
  successCount: number;
  successRate: number;
  avgThroughputMbps: number;
  records: Array<{ attempt: number; success: boolean; bytes: number; ms: number }>;
}

export interface StabilityTestResult {
  durationSec: number;
  simulatedMinutes: number;
  packetLoss: number;
  avgLatencyMs: number;
  maxLatencyMs: number;
  uptime: number;
  samples: Array<{ t: number; latency: number; loss: number }>;
}

export interface RecoveryTestResult {
  disconnectDurationSec: number;
  recoveryDurationSec: number;
  recovered: boolean;
  withinLimit: boolean;
  message: string;
}

export interface ExclusiveTestResult {
  groupId: string;
  currentUser: string | null;
  attemptUser: string;
  allowed: boolean;
  message: string;
}

export interface NetworkAdapter {
  ping(host: string): Promise<PingResult>;
  wgShow(): Promise<WgStatus>;
  probePort(host: string, port: number): Promise<PortProbeResult>;
  crossGroupIsolation(groupAId: string, groupBId: string): Promise<IsolationTestResult>;
  publicToPrivateControl(): Promise<ControlTestResult>;
  privateToPublicUpload(count?: number): Promise<UploadTestResult>;
  stabilityTest(simulatedMinutes?: number): Promise<StabilityTestResult>;
  disconnectRecovery(): Promise<RecoveryTestResult>;
  tryExclusiveAccess(groupId: string, userName: string): Promise<ExclusiveTestResult>;
}

export type {
  PingResult as NetworkPingResult,
  WgStatus as NetworkWgStatus,
};

import type {
  NetworkAdapter,
  PingResult,
  WgStatus,
  PortProbeResult,
  IsolationTestResult,
  ControlTestResult,
  UploadTestResult,
  StabilityTestResult,
  RecoveryTestResult,
  ExclusiveTestResult,
} from './networkAdapter';
import { NETWORK_GROUPS } from '@/data/networkTopology';

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export const mockNetworkAdapter: NetworkAdapter = {
  async ping(host: string): Promise<PingResult> {
    await delay(80 + Math.random() * 60);
    const isPrivate = host.startsWith('192.168.');
    return {
      host,
      reachable: !isPrivate,
      rttMs: isPrivate ? 0 : 12 + Math.random() * 8,
      packetLoss: isPrivate ? 100 : 0,
    };
  },

  async wgShow(): Promise<WgStatus> {
    await delay(100);
    return {
      interface: 'wg0',
      publicKey: 'mK8xP2vQ9nR4wT7yU1zA3bC5dE6fG0hI=',
      listeningPort: 51820,
      peers: [
        {
          publicKey: 'aB3cD4eF5gH6iJ7kL8mN9oP0qR1sT2uV=',
          endpoint: '203.0.113.10:51820',
          allowedIps: '192.168.0.0/16',
          latestHandshake: '45 seconds ago',
          transferRx: '128.4 MiB',
          transferTx: '86.2 MiB',
        },
      ],
    };
  },

  async probePort(host: string, port: number): Promise<PortProbeResult> {
    await delay(60);
    const open = port === 443 || port === 51820 || port === 8000;
    return { host, port, open, latencyMs: open ? 8 + Math.random() * 5 : 0 };
  },

  async crossGroupIsolation(groupAId: string, groupBId: string): Promise<IsolationTestResult> {
    await delay(400);
    const ga = NETWORK_GROUPS.find((g) => g.id === groupAId);
    const gb = NETWORK_GROUPS.find((g) => g.id === groupBId);
    const hostA = ga?.devices[0]?.ip ?? '192.168.0.1';
    const hostB = gb?.devices[0]?.ip ?? '192.168.0.2';
    return {
      groupA: ga?.name ?? groupAId,
      groupB: gb?.name ?? groupBId,
      isolated: true,
      pingAttempts: 4,
      successCount: 0,
      detail: `跨组探测 ${hostA} → ${hostB}：4 次 ICMP 全部超时，${ga?.name} 与 ${gb?.name} 组间访问控制生效，逻辑隔离验证通过`,
    };
  },

  async publicToPrivateControl(): Promise<ControlTestResult> {
    await delay(350);
    return {
      success: true,
      commandId: `CMD-${Date.now().toString(36).toUpperCase()}`,
      path: '公网平台 → 公网节点中转访问 → WireGuard → 演示主机 → 内网交换机 → 目标设备',
      latencyMs: 28,
      message: '云台控制指令下发成功，设备已响应 PTZ 回执',
    };
  },

  async privateToPublicUpload(count = 10): Promise<UploadTestResult> {
    const records: UploadTestResult['records'] = [];
    for (let i = 1; i <= count; i++) {
      await delay(80);
      records.push({
        attempt: i,
        success: true,
        bytes: 256000 + Math.floor(Math.random() * 64000),
        ms: 45 + Math.floor(Math.random() * 20),
      });
    }
    return {
      totalAttempts: count,
      successCount: count,
      successRate: 100,
      avgThroughputMbps: 12.8,
      records,
    };
  },

  async stabilityTest(simulatedMinutes = 5): Promise<StabilityTestResult> {
    await delay(1200);
    const samples: StabilityTestResult['samples'] = [];
    for (let i = 0; i < 20; i++) {
      samples.push({
        t: i * (simulatedMinutes * 3),
        latency: 18 + Math.random() * 6,
        loss: Math.random() * 0.3,
      });
    }
    return {
      durationSec: 1.2,
      simulatedMinutes,
      packetLoss: 0.12,
      avgLatencyMs: 21.4,
      maxLatencyMs: 32.8,
      uptime: 100,
      samples,
    };
  },

  async disconnectRecovery(): Promise<RecoveryTestResult> {
    await delay(800);
    const recoveryDurationSec = 8 + Math.random() * 12;
    return {
      disconnectDurationSec: 3,
      recoveryDurationSec: Math.round(recoveryDurationSec * 10) / 10,
      recovered: true,
      withinLimit: recoveryDurationSec <= 30,
      message: `链路中断 3s 后自动重连，恢复耗时 ${recoveryDurationSec.toFixed(1)}s（≤30s）`,
    };
  },

  async tryExclusiveAccess(groupId: string, userName: string): Promise<ExclusiveTestResult> {
    await delay(200);
    const group = NETWORK_GROUPS.find((g) => g.id === groupId);
    const current = group?.devices.find((d) => d.occupiedUser)?.occupiedUser ?? null;
    if (current && current !== userName) {
      return {
        groupId,
        currentUser: current,
        attemptUser: userName,
        allowed: false,
        message: `拒绝接入：${group?.name} 已被「${current}」独占，「${userName}」无法接入`,
      };
    }
    return {
      groupId,
      currentUser: current ?? userName,
      attemptUser: userName,
      allowed: true,
      message: current ? `「${userName}」已在组内` : `「${userName}」成功占用 ${group?.name}`,
    };
  },
};

let adapter: NetworkAdapter = mockNetworkAdapter;

export function getNetworkAdapter(): NetworkAdapter {
  return adapter;
}

export function setNetworkAdapter(a: NetworkAdapter) {
  adapter = a;
}

/** 真实环境占位 — 后续对接 ping / wg show / 端口探测 */
export const realNetworkAdapter: NetworkAdapter = {
  async ping(host) {
    console.warn('[realNetworkAdapter] ping not implemented, host=', host);
    return mockNetworkAdapter.ping(host);
  },
  async wgShow() {
    console.warn('[realNetworkAdapter] wgShow not implemented');
    return mockNetworkAdapter.wgShow();
  },
  async probePort(host, port) {
    console.warn('[realNetworkAdapter] probePort not implemented', host, port);
    return mockNetworkAdapter.probePort(host, port);
  },
  crossGroupIsolation: (...a) => mockNetworkAdapter.crossGroupIsolation(...a),
  publicToPrivateControl: () => mockNetworkAdapter.publicToPrivateControl(),
  privateToPublicUpload: (c) => mockNetworkAdapter.privateToPublicUpload(c),
  stabilityTest: (m) => mockNetworkAdapter.stabilityTest(m),
  disconnectRecovery: () => mockNetworkAdapter.disconnectRecovery(),
  tryExclusiveAccess: (...a) => mockNetworkAdapter.tryExclusiveAccess(...a),
};

export default mockNetworkAdapter;

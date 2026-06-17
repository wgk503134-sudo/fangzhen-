import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import {
  NETWORK_GROUPS,
  type NetworkGroup,
} from '@/data/networkTopology';
import { getNetworkAdapter } from '@/adapters/mockNetworkAdapter';
import type { ExclusiveTestResult } from '@/adapters/networkAdapter';

export interface TestRecord {
  id: string;
  testType: string;
  status: 'pass' | 'fail' | 'running';
  summary: string;
  detail: string;
  metrics: Record<string, string | number>;
  timestamp: string;
}

const STORAGE_KEY = 'sec-sim-network-tests';

function loadRecords(): TestRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return [];
}

function saveRecords(records: TestRecord[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records.slice(0, 50)));
}

function genId() {
  return `test-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
}

export const useNetworkStore = defineStore('network', () => {
  const groups = ref<NetworkGroup[]>(
    JSON.parse(JSON.stringify(NETWORK_GROUPS)),
  );
  const selectedGroupId = ref<string>('grp-1');
  const testRecords = ref<TestRecord[]>(loadRecords());
  const running = ref(false);
  const lastExclusive = ref<ExclusiveTestResult | null>(null);

  const selectedGroup = computed(
    () => groups.value.find((g) => g.id === selectedGroupId.value) ?? groups.value[0],
  );

  function selectGroup(id: string) {
    selectedGroupId.value = id;
  }

  function addRecord(
    testType: string,
    status: TestRecord['status'],
    summary: string,
    detail: string,
    metrics: Record<string, string | number> = {},
  ) {
    const rec: TestRecord = {
      id: genId(),
      testType,
      status,
      summary,
      detail,
      metrics,
      timestamp: new Date().toISOString(),
    };
    testRecords.value.unshift(rec);
    saveRecords(testRecords.value);
    return rec;
  }

  async function runIsolationTest(groupBId?: string) {
    running.value = true;
    const adapter = getNetworkAdapter();
    const bId = groupBId ?? (selectedGroupId.value === 'grp-1' ? 'grp-2' : 'grp-1');
    const result = await adapter.crossGroupIsolation(selectedGroupId.value, bId);
    running.value = false;
    addRecord(
      '6 组逻辑隔离测试',
      result.isolated ? 'pass' : 'fail',
      `${result.groupA} ↔ ${result.groupB}：${result.isolated ? '不互通' : '异常互通'}`,
      result.detail,
      { pingAttempts: result.pingAttempts, successCount: result.successCount },
    );
    return result;
  }

  async function runPublicControlTest() {
    running.value = true;
    const result = await getNetworkAdapter().publicToPrivateControl();
    running.value = false;
    addRecord(
      '公网→内网控制测试',
      result.success ? 'pass' : 'fail',
      result.message,
      `指令 ID: ${result.commandId}，路径: ${result.path}`,
      { latencyMs: result.latencyMs },
    );
    return result;
  }

  async function runUploadTest() {
    running.value = true;
    const result = await getNetworkAdapter().privateToPublicUpload(10);
    running.value = false;
    addRecord(
      '内网→公网上传测试',
      result.successRate >= 100 ? 'pass' : 'fail',
      `连续 ${result.totalAttempts} 次上传，成功率 ${result.successRate}%`,
      result.records.map((r) => `#${r.attempt} ${r.bytes}B ${r.ms}ms`).join('; '),
      {
        successRate: result.successRate,
        avgThroughputMbps: result.avgThroughputMbps,
      },
    );
    return result;
  }

  async function runStabilityTest() {
    running.value = true;
    const result = await getNetworkAdapter().stabilityTest(5);
    running.value = false;
    addRecord(
      '5分钟稳定性模拟',
      result.uptime >= 99 ? 'pass' : 'fail',
      `模拟 ${result.simulatedMinutes}min：丢包 ${result.packetLoss}%，均延迟 ${result.avgLatencyMs}ms`,
      `持续通信正常，最大延迟 ${result.maxLatencyMs}ms，在线率 ${result.uptime}%`,
      {
        packetLoss: result.packetLoss,
        avgLatencyMs: result.avgLatencyMs,
        maxLatencyMs: result.maxLatencyMs,
        simulatedMinutes: result.simulatedMinutes,
      },
    );
    return result;
  }

  async function runRecoveryTest() {
    running.value = true;
    const result = await getNetworkAdapter().disconnectRecovery();
    running.value = false;
    addRecord(
      '断连恢复测试',
      result.withinLimit ? 'pass' : 'fail',
      result.message,
      `中断 ${result.disconnectDurationSec}s，恢复 ${result.recoveryDurationSec}s`,
      { recoveryDurationSec: result.recoveryDurationSec, withinLimit: result.withinLimit ? 1 : 0 },
    );
    return result;
  }

  async function runExclusiveTest(attemptUser: string) {
    running.value = true;
    const g = groups.value.find((x) => x.id === selectedGroupId.value);
    const current = g?.devices.find((d) => d.occupiedUser)?.occupiedUser ?? null;

    let result: ExclusiveTestResult;
    if (current && current !== attemptUser) {
      result = {
        groupId: selectedGroupId.value,
        currentUser: current,
        attemptUser,
        allowed: false,
        message: `拒绝接入：${g?.name} 已被「${current}」独占，「${attemptUser}」无法接入`,
      };
    } else {
      if (g) g.devices.forEach((d) => { d.occupiedUser = attemptUser; });
      result = {
        groupId: selectedGroupId.value,
        currentUser: attemptUser,
        attemptUser,
        allowed: true,
        message: current ? `「${attemptUser}」已在组内` : `「${attemptUser}」成功占用 ${g?.name}`,
      };
    }

    await delay(200);
    lastExclusive.value = result;
    running.value = false;
    addRecord(
      '独占接入测试',
      result.allowed ? 'pass' : 'fail',
      result.message,
      `当前用户: ${result.currentUser ?? '无'}，尝试: ${result.attemptUser}`,
      { allowed: result.allowed ? 1 : 0 },
    );
    return result;
  }

  function delay(ms: number) {
    return new Promise((r) => setTimeout(r, ms));
  }

  function clearTestRecords() {
    testRecords.value = [];
    saveRecords([]);
  }

  return {
    groups,
    selectedGroupId,
    selectedGroup,
    testRecords,
    running,
    lastExclusive,
    selectGroup,
    addRecord,
    runIsolationTest,
    runPublicControlTest,
    runUploadTest,
    runStabilityTest,
    runRecoveryTest,
    runExclusiveTest,
    clearTestRecords,
  };
});

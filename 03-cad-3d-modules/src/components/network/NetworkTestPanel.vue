<script setup lang="ts">

import { ref, computed } from 'vue';

import { ElMessage } from 'element-plus';

import { useNetworkStore } from '@/stores/network';

import { useDemoStore } from '@/stores/demo';

import { SCORE_MODULES } from '@/data/scoreItems';



const net = useNetworkStore();

const demo = useDemoStore();



const attemptUser = ref('测试员B');



const netLogs = computed(() =>

  demo.logs.filter((l) => l.module === '虚实组网').slice(0, 6),

);



const scoreItems = computed(

  () => SCORE_MODULES.find((m) => m.id === 'network')?.items ?? [],

);



function log(action: string, msg: string, status: 'success' | 'warning' | 'info' = 'success') {

  demo.addLog(action, '虚实组网', msg, status);

}



async function runIsolation() {

  const r = await net.runIsolationTest();

  log('6 组逻辑隔离测试', r.detail, r.isolated ? 'success' : 'warning');

  demo.completeScoreItem('net-topology-isolation', r.detail);

}



async function runControl() {

  const r = await net.runPublicControlTest();

  log('公网节点中转访问', `${r.message} (${r.latencyMs}ms)`, 'success');

  demo.completeScoreItem('net-public-private-communication', r.message);

}



async function runUpload() {

  const r = await net.runUploadTest();

  log('内网→公网通信验证', `10 次成功率 ${r.successRate}%，吞吐 ${r.avgThroughputMbps}Mbps`, 'success');

  demo.completeScoreItem('net-public-private-communication', `上传成功率 ${r.successRate}%`);

}



async function runStability() {

  const r = await net.runStabilityTest();

  log(

    '组网稳定性测试',

    `丢包 ${r.packetLoss}%，均延迟 ${r.avgLatencyMs}ms，在线 ${r.uptime}%`,

    'success',

  );

  demo.completeScoreItem('net-stability-recovery', `稳定性：丢包 ${r.packetLoss}%`);

}



async function runRecovery() {

  const r = await net.runRecoveryTest();

  log('断连恢复', r.message, r.withinLimit ? 'success' : 'warning');

  demo.completeScoreItem('net-stability-recovery', r.message);

}



async function runExclusive() {

  const r = await net.runExclusiveTest(attemptUser.value);

  log('设备独占隔离', r.message, r.allowed ? 'success' : 'warning');

  if (!r.allowed) ElMessage.warning(r.message);

  else ElMessage.success(r.message);

  demo.completeScoreItem('net-exclusive-permission', r.message);

}

</script>



<template>

  <div class="test-panel">

    <div class="section">

      <div class="section-title">通信测试</div>

      <el-button size="small" type="primary" :loading="net.running" @click="runControl">

        公网节点中转访问

      </el-button>

      <el-button size="small" :loading="net.running" @click="runUpload">

        内网→公网通信×10

      </el-button>

      <el-button size="small" :loading="net.running" @click="runStability">

        5min 稳定性

      </el-button>

      <el-button size="small" :loading="net.running" @click="runRecovery">

        断连恢复

      </el-button>

    </div>



    <div class="section">

      <div class="section-title">逻辑隔离测试</div>

      <el-button size="small" type="warning" :loading="net.running" @click="runIsolation">

        6 组逻辑隔离

      </el-button>

      <div class="hint">同交换机同网段 · 组间访问控制 · ICMP 跨组探测</div>

    </div>



    <div class="section">

      <div class="section-title">权限隔离 / 设备独占</div>

      <el-input v-model="attemptUser" size="small" placeholder="尝试接入用户名" />

      <el-button size="small" style="margin-top: 8px" :loading="net.running" @click="runExclusive">

        尝试独占接入当前组

      </el-button>

      <div v-if="net.lastExclusive" class="exclusive-msg">

        {{ net.lastExclusive.message }}

      </div>

    </div>



    <div class="section">

      <div class="section-title">评分验收</div>

      <div

        v-for="item in scoreItems"

        :key="item.id"

        class="score-row"

        :class="{ done: demo.completedIds.includes(item.id) }"

      >

        {{ item.title }} ({{ item.points }}分)

      </div>

    </div>



    <div class="section log-section">

      <div class="section-title">操作日志</div>

      <div v-for="log in netLogs" :key="log.id" class="log-line">

        <span class="t">{{ new Date(log.timestamp).toLocaleTimeString('zh-CN') }}</span>

        {{ log.action }}：{{ log.message }}

      </div>

    </div>

  </div>

</template>



<style scoped lang="scss">

.test-panel {

  height: 100%;

  overflow-y: auto;

  padding: 12px;

  font-size: 12px;

}



.section {

  margin-bottom: 14px;

  padding-bottom: 12px;

  border-bottom: 1px solid var(--border-color);

}



.section-title {

  font-weight: 600;

  font-size: 13px;

  color: #e8f4ff;

  margin-bottom: 8px;

}



.el-button {

  margin: 0 4px 6px 0;

}



.hint {

  font-size: 10px;

  color: var(--text-muted);

  margin-top: 6px;

}



.exclusive-msg {

  margin-top: 8px;

  padding: 8px;

  border-radius: 4px;

  background: rgba(79, 195, 247, 0.08);

  font-size: 11px;

  line-height: 1.4;

}



.score-row {

  padding: 4px 0;

  color: var(--text-muted);



  &.done {

    color: #66bb6a;

  }

}



.log-section {

  border-bottom: none;

}



.log-line {

  padding: 3px 0;

  line-height: 1.4;

  color: #8ba3c7;



  .t {

    color: var(--text-muted);

    margin-right: 6px;

  }

}

</style>



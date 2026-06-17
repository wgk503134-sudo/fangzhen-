<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import {
  VideoPlay,
  Delete,
  Document,
  Refresh,
  CircleCheck,
  SwitchButton,
} from '@element-plus/icons-vue';
import { useDemoStore } from '@/stores/demo';
import { useThreeDemoStore } from '@/stores/threeDemo';
import { useDigitalTwinStore } from '@/stores/digitalTwin';
import { useNetworkStore } from '@/stores/network';
import { TOTAL_SCORE } from '@/data/scoreItems';
import { MODULE_STATE_LABELS } from '@/data/demoScript';
import DemoScriptPanel from '@/components/DemoScriptPanel.vue';
import { useCadStore } from '@/stores/cad';
import { generateFullAcceptanceReport } from '@/utils/fullReport';

const demo = useDemoStore();
const cad = useCadStore();
const three = useThreeDemoStore();
const twin = useDigitalTwinStore();
const net = useNetworkStore();
const router = useRouter();

onMounted(() => {
  if (demo.logs.length === 0) {
    demo.addLog('平台启动', 'Dashboard', '招标现场演示平台已加载（离线 Mock，adapter 预留真实接入）', 'info');
  }
});

const moduleStatuses = computed(() =>
  demo.moduleScores.map((mod) => ({
    ...mod,
    state: demo.getModuleState(mod.id, net.testRecords.length, twin.evidenceRecords.length),
    stateLabel: MODULE_STATE_LABELS[demo.getModuleState(mod.id, net.testRecords.length, twin.evidenceRecords.length)],
  })),
);

function stateTagType(state: string) {
  if (state === 'evidence_generated') return 'success';
  if (state === 'completed') return 'success';
  if (state === 'in_progress') return 'warning';
  return 'info';
}

function handleCheck() {
  demo.checkDemoReady();
}

function enterDemoMode() {
  demo.enterPresentationMode();
  ElMessage.success('已进入演示模式，请按推荐顺序演示各模块');
  router.push('/three-editor');
}

function exitDemoMode() {
  demo.exitPresentationMode();
  ElMessage.info('已退出演示模式');
}

async function handleClearAll() {
  await ElMessageBox.confirm(
    '将清空所有评分进度、操作日志、导出记录与各模块业务数据，是否继续？',
    '一键清空演示数据',
    { type: 'warning', confirmButtonText: '确认清空', cancelButtonText: '取消' },
  );
  net.clearTestRecords();
  three.clearAll();
  twin.clearAll();
  cad.clearAll();
  await demo.clearAllDemoData();
  ElMessage.warning('演示数据已清空，可重新跑完整 30 分演示');
}

function handleGenerateReport() {
  const twinSlice = {
    wallLayout: twin.wallLayout,
    camerasOnWall: twin.camerasOnWallCount,
    syncLatencyMs: twin.syncLatency,
    scoreFlags: twin.scoreFlags,
    evidenceRecords: twin.evidenceRecords,
    keyboardActions: twin.keyboardActions,
    presets: twin.presets,
    cruiseConfig: twin.cruiseConfig,
    trackRecords: twin.trackRecords.map((t) => ({ id: t.id, name: t.name, pointCount: t.points.length })),
    alarms: twin.alarms,
    alarmFilters: twin.alarmFilters,
    replayState: twin.replayState,
  };
  const { mdFile, jsonFile, payload } = generateFullAcceptanceReport(
    demo.completedIds,
    demo.scoreRecords,
    demo.logs,
    demo.exportRecords,
    net.testRecords,
    demo.alarmRecords,
    twinSlice,
  );
  demo.markReportGenerated(mdFile, jsonFile);
  demo.addLog(
    '生成完整验收报告',
    'Dashboard',
    `已导出 ${mdFile} 与 ${jsonFile}，得分 ${payload.meta.earnedScore}/${payload.meta.totalScore}`,
    'success',
  );
  ElMessage.success(`验收报告已生成：${mdFile}`);
}
</script>

<template>
  <div class="dashboard">
    <!-- 平台说明 -->
    <div class="panel intro-panel">
      <h2 class="intro-title">招标现场演示平台</h2>
      <p class="intro-text">
        本平台用于安防虚拟仿真招标现场演示与评委验收，当前为<strong>离线 Mock 演示版</strong>。
        真实设备能力已通过 <code>adapter</code> 层预留，可逐步接入真实 3D 导出、ONVIF、RTSP、WireGuard、解码器上墙等接口。
      </p>
      <div class="intro-tags">
        <el-tag effect="dark" type="success">总分 {{ TOTAL_SCORE }} 分</el-tag>
        <el-tag effect="plain">mock-first-real-adapter-ready</el-tag>
        <el-tag v-if="demo.presentationMode" effect="dark" type="warning">演示模式进行中</el-tag>
      </div>
    </div>

    <!-- 演示控制台 -->
    <div class="panel console-panel">
      <div class="section-title row-head">
        <span>演示控制台</span>
        <el-tag size="small" :type="demo.reportGenerated ? 'success' : 'info'">
          报告：{{ demo.reportGenerated ? '已生成' : '未生成' }}
        </el-tag>
      </div>
      <el-row :gutter="12" class="console-actions">
        <el-col :span="6">
          <el-button
            v-if="!demo.presentationMode"
            type="warning"
            :icon="VideoPlay"
            style="width: 100%"
            @click="enterDemoMode"
          >
            一键进入演示模式
          </el-button>
          <el-button
            v-else
            type="info"
            :icon="SwitchButton"
            style="width: 100%"
            plain
            @click="exitDemoMode"
          >
            退出演示模式
          </el-button>
        </el-col>
        <el-col :span="6">
          <el-button type="danger" :icon="Delete" plain style="width: 100%" @click="handleClearAll">
            一键清空演示数据
          </el-button>
        </el-col>
        <el-col :span="6">
          <el-button type="success" :icon="Document" style="width: 100%" @click="handleGenerateReport">
            生成完整验收报告
          </el-button>
        </el-col>
        <el-col :span="6">
          <el-button type="primary" :icon="CircleCheck" plain style="width: 100%" @click="handleCheck">
            执行自检
          </el-button>
        </el-col>
      </el-row>
      <div v-if="demo.reportGenerated" class="report-meta">
        最近报告：{{ demo.lastReportMarkdown }} · {{ new Date(demo.reportGeneratedAt!).toLocaleString('zh-CN') }}
      </div>
    </div>

    <!-- 顶部汇总 -->
    <el-row :gutter="16" class="summary-row">
      <el-col :span="6">
        <div class="panel stat-panel highlight">
          <div class="stat-label">当前总分</div>
          <div class="stat-value">
            {{ demo.totalEarnedPoints }}
            <span class="stat-unit">/ {{ TOTAL_SCORE }} 分</span>
          </div>
          <div class="demo-max-hint">可演示上限 {{ demo.demoAvailableMaxScore }} / {{ TOTAL_SCORE }} 分</div>
          <el-progress :percentage="demo.completionRate" :stroke-width="8" color="#4fc3f7" style="margin-top: 12px" />
        </div>
      </el-col>
      <el-col :span="6">
        <div class="panel stat-panel">
          <div class="stat-label">已完成得分</div>
          <div class="stat-value">{{ demo.totalEarnedPoints }} <span class="stat-unit">分</span></div>
          <div class="demo-max-hint">子项 {{ demo.completedCount }}/{{ demo.totalItemCount }}</div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="panel stat-panel">
          <div class="stat-label">可演示上限</div>
          <div class="stat-value">{{ demo.demoAvailableMaxScore }} <span class="stat-unit">分</span></div>
          <div class="demo-max-hint">四大模块均已就绪</div>
        </div>
      </el-col>
      <el-col :span="6">
        <div class="panel stat-panel">
          <div class="stat-label">报告生成状态</div>
          <div class="stat-value status-text">{{ demo.reportGenerated ? '已生成' : '待生成' }}</div>
          <div class="demo-max-hint">{{ demo.statusLabels[demo.demoStatus] }}</div>
        </div>
      </el-col>
    </el-row>

    <!-- 四大模块状态 -->
    <div class="section-title">四大模块演示状态</div>
    <el-row :gutter="16">
      <el-col v-for="mod in moduleStatuses" :key="mod.id" :span="6">
        <div class="panel module-card">
          <div class="module-head">
            <span class="module-name">{{ mod.name }}</span>
            <el-tag size="small" :type="stateTagType(mod.state)" effect="dark">{{ mod.stateLabel }}</el-tag>
          </div>
          <div class="module-score">
            <span class="earned">{{ mod.earnedPoints }}</span>
            <span class="sep">/</span>
            <span class="total">{{ mod.totalPoints }}</span>
          </div>
          <el-progress
            :percentage="mod.rate"
            :stroke-width="6"
            :color="mod.rate >= 100 ? '#66bb6a' : '#4fc3f7'"
          />
          <div class="module-sub">子项 {{ mod.doneCount }}/{{ mod.totalItems }}</div>
          <div class="sub-items">
            <div
              v-for="item in mod.items"
              :key="item.id"
              class="sub-item"
              :class="{ done: demo.completedIds.includes(item.id) }"
            >
              <span class="sub-title">{{ item.title }}</span>
              <span class="sub-pts">{{ item.points }}分</span>
            </div>
          </div>
        </div>
      </el-col>
    </el-row>

    <DemoScriptPanel />

    <!-- 最近操作日志 -->
    <div class="panel log-panel">
      <div class="section-title row-head">
        <span>最近操作日志</span>
        <el-button :icon="Refresh" size="small" text @click="handleCheck">刷新状态</el-button>
      </div>
      <el-table :data="demo.logs.slice(0, 10)" size="small" stripe empty-text="暂无日志">
        <el-table-column label="时间" width="100">
          <template #default="{ row }">{{ new Date(row.timestamp).toLocaleTimeString('zh-CN') }}</template>
        </el-table-column>
        <el-table-column prop="module" label="模块" width="120" />
        <el-table-column prop="action" label="操作" width="140" />
        <el-table-column prop="message" label="结果" min-width="240" />
        <el-table-column label="状态" width="80">
          <template #default="{ row }">
            <el-tag
              :type="row.status === 'success' ? 'success' : row.status === 'warning' ? 'warning' : 'info'"
              size="small"
            >{{ row.status }}</el-tag>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<style scoped lang="scss">
.dashboard {
  max-width: 1600px;
}

.panel {
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: 10px;
  padding: 18px;
  box-shadow: var(--panel-shadow);
  margin-bottom: 16px;
}

.intro-panel {
  border-color: rgba(79, 195, 247, 0.35);
  background: linear-gradient(145deg, rgba(21, 101, 192, 0.12), var(--bg-panel));
}

.intro-title {
  margin: 0 0 8px;
  font-size: 18px;
  color: #e8f4ff;
}

.intro-text {
  margin: 0 0 12px;
  font-size: 13px;
  color: #8ba3c7;
  line-height: 1.7;

  code {
    color: #4fc3f7;
    background: rgba(79, 195, 247, 0.1);
    padding: 1px 6px;
    border-radius: 4px;
  }
}

.intro-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.console-actions {
  margin-bottom: 8px;
}

.report-meta {
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 8px;
}

.stat-panel {
  min-height: 130px;
  margin-bottom: 0;
}

.stat-panel.highlight {
  border-color: rgba(79, 195, 247, 0.35);
  background: linear-gradient(145deg, rgba(21, 101, 192, 0.15), var(--bg-panel));
}

.stat-label {
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 8px;
}

.stat-value {
  font-size: 32px;
  font-weight: 700;
  color: #4fc3f7;
  line-height: 1.2;
}

.stat-unit {
  font-size: 16px;
  font-weight: 400;
  color: var(--text-muted);
}

.demo-max-hint {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 6px;
}

.status-text {
  font-size: 22px;
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  color: #e8f4ff;
  margin: 4px 0 12px;
}

.row-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 0;
}

.summary-row {
  margin-bottom: 4px;
}

.module-card {
  min-height: 260px;
  margin-bottom: 16px;
}

.module-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.module-name {
  font-size: 14px;
  font-weight: 600;
  color: #e8f4ff;
}

.module-score {
  margin-bottom: 10px;

  .earned {
    font-size: 28px;
    font-weight: 700;
    color: #4fc3f7;
  }

  .sep {
    color: var(--text-muted);
    margin: 0 4px;
  }

  .total {
    font-size: 18px;
    color: var(--text-muted);
  }
}

.module-sub {
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 8px;
}

.sub-items {
  margin-top: 12px;
  border-top: 1px solid var(--border-color);
  padding-top: 10px;
}

.sub-item {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  padding: 4px 0;
  color: var(--text-muted);

  &.done {
    color: #66bb6a;

    .sub-title::before {
      content: '✓ ';
    }
  }
}

.sub-pts {
  font-size: 11px;
  opacity: 0.8;
}

.log-panel {
  margin-top: 8px;
}
</style>

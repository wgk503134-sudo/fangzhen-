<script setup lang="ts">
import { computed, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Download, Document, Delete } from '@element-plus/icons-vue';
import { useDemoStore } from '@/stores/demo';
import { useNetworkStore } from '@/stores/network';
import { useThreeDemoStore } from '@/stores/threeDemo';
import { useDigitalTwinStore } from '@/stores/digitalTwin';
import { SCORE_MODULES, TOTAL_SCORE } from '@/data/scoreItems';
import { ADAPTER_INTEGRATION_NOTES, PLATFORM_MODE } from '@/data/adapterNotes';
import { MODULE_STATE_LABELS } from '@/data/demoScript';
import { useCadStore } from '@/stores/cad';
import {
  reportToMarkdown,
  downloadText,
  inferEvidenceFromLogs,
} from '@/utils/reportExport';
import {
  buildExtendedReportPayload,
  generateFullAcceptanceReport,
} from '@/utils/fullReport';

const demo = useDemoStore();
const net = useNetworkStore();
const three = useThreeDemoStore();
const twin = useDigitalTwinStore();
const cad = useCadStore();

const viewMode = ref<'detail' | 'judge'>('judge');

const judgeModules = computed(() =>
  SCORE_MODULES.map((mod) => {
    const items = mod.items.map((item) => {
      const rec = demo.getScoreRecord(item.id);
      const completed = demo.completedIds.includes(item.id);
      return {
        ...item,
        completed,
        completedAt: rec?.completedAt ?? null,
        evidence:
          rec?.evidence ??
          (completed ? inferEvidenceFromLogs(item.id, demo.logs) : '—'),
      };
    });
    const earned = items.filter((i) => i.completed).reduce((s, i) => s + i.points, 0);
    const state = demo.getModuleState(mod.id, net.testRecords.length, twin.evidenceRecords.length);
    return {
      ...mod,
      earned,
      items,
      state,
      stateLabel: MODULE_STATE_LABELS[state],
    };
  }),
);

function twinSlice() {
  return {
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
}

function buildPayload() {
  return buildExtendedReportPayload(
    demo.completedIds,
    demo.scoreRecords,
    demo.logs,
    demo.exportRecords,
    net.testRecords,
    demo.alarmRecords,
    twinSlice(),
  );
}

const exports3d = computed(() =>
  demo.exportRecords.filter((r) => r.module === 'three-editor'),
);
const exportsCad = computed(() =>
  demo.exportRecords.filter((r) => r.module === 'cad-editor'),
);
const exportsTwin = computed(() =>
  demo.exportRecords.filter((r) => r.module === 'digital-twin'),
);
const exportsNetwork = computed(() =>
  demo.exportRecords.filter((r) => r.module === 'network'),
);

function exportMarkdown() {
  const payload = buildPayload();
  const md = reportToMarkdown(payload);
  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `招标演示验收报告_${ts}.md`;
  downloadText(md, fileName, 'text/markdown;charset=utf-8');
  demo.markReportGenerated(fileName, demo.lastReportJson ?? '');
  demo.addLog('导出 Markdown 报告', '报告中心', `已生成 ${fileName}，得分 ${payload.meta.earnedScore}/${payload.meta.totalScore}`, 'success');
  ElMessage.success(`Markdown 报告已下载：${fileName}`);
}

function exportJson() {
  const payload = buildPayload();
  const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const fileName = `招标演示验收报告_${ts}.json`;
  downloadText(JSON.stringify(payload, null, 2), fileName, 'application/json');
  demo.markReportGenerated(demo.lastReportMarkdown ?? '', fileName);
  demo.addLog('导出 JSON 报告', '报告中心', `已生成 ${fileName}`, 'success');
  ElMessage.success(`JSON 报告已下载：${fileName}`);
}

function exportFullReport() {
  const { mdFile, jsonFile, payload } = generateFullAcceptanceReport(
    demo.completedIds,
    demo.scoreRecords,
    demo.logs,
    demo.exportRecords,
    net.testRecords,
    demo.alarmRecords,
    twinSlice(),
  );
  demo.markReportGenerated(mdFile, jsonFile);
  demo.addLog('生成完整验收报告', '报告中心', `已导出 ${mdFile} 与 ${jsonFile}，得分 ${payload.meta.earnedScore}/${payload.meta.totalScore}`, 'success');
  ElMessage.success(`完整验收报告已生成`);
}

async function clearAll() {
  await ElMessageBox.confirm(
    '将清空所有评分进度、操作日志、导出记录、组网测试与报警记录，是否继续？',
    '一键清空演示数据',
    { type: 'warning', confirmButtonText: '确认清空', cancelButtonText: '取消' },
  );
  net.clearTestRecords();
  three.clearAll();
  twin.clearAll();
  cad.clearAll();
  await demo.clearAllDemoData();
  ElMessage.warning('演示数据已清空');
}

function fmtTime(iso: string | null) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('zh-CN');
}

function fmtLogTime(iso: string) {
  return new Date(iso).toLocaleString('zh-CN');
}

function alarmLevelType(level: string) {
  if (level === 'critical') return 'danger';
  if (level === 'warning') return 'warning';
  return 'info';
}
</script>

<template>
  <div class="report-center">
    <div class="report-header">
      <div>
        <h2 class="title">演示报告中心</h2>
        <p class="subtitle">招标现场演示证据汇总 · 离线生成</p>
      </div>
      <div class="header-actions">
        <el-radio-group v-model="viewMode" size="small">
          <el-radio-button label="judge">评委验收视图</el-radio-button>
          <el-radio-button label="detail">详细证据视图</el-radio-button>
        </el-radio-group>
        <el-button :icon="Document" type="primary" @click="exportFullReport">生成完整验收报告</el-button>
        <el-button :icon="Document" plain @click="exportMarkdown">导出 Markdown</el-button>
        <el-button :icon="Download" type="success" @click="exportJson">导出 JSON</el-button>
        <el-button :icon="Delete" type="danger" plain @click="clearAll">一键清空演示数据</el-button>
      </div>
    </div>

    <!-- 评委验收视图 -->
    <div v-if="viewMode === 'judge'" class="judge-view">
      <el-row :gutter="16" class="summary-row">
        <el-col :span="5">
          <div class="panel stat">
            <div class="stat-label">招标总分</div>
            <div class="stat-val">{{ TOTAL_SCORE }} 分</div>
          </div>
        </el-col>
        <el-col :span="5">
          <div class="panel stat highlight">
            <div class="stat-label">当前得分</div>
            <div class="stat-val">{{ demo.totalEarnedPoints }} 分</div>
            <el-progress :percentage="demo.completionRate" :stroke-width="8" color="#4fc3f7" />
          </div>
        </el-col>
        <el-col :span="5">
          <div class="panel stat">
            <div class="stat-label">可演示上限</div>
            <div class="stat-val">{{ demo.demoAvailableMaxScore }} / {{ TOTAL_SCORE }}</div>
          </div>
        </el-col>
        <el-col :span="4">
          <div class="panel stat">
            <div class="stat-label">已完成子项</div>
            <div class="stat-val">{{ demo.completedCount }}/{{ demo.totalItemCount }}</div>
          </div>
        </el-col>
        <el-col :span="5">
          <div class="panel stat">
            <div class="stat-label">平台模式</div>
            <div class="platform-mode">
              <el-tag size="small" type="success">demoMode</el-tag>
              <el-tag size="small">{{ PLATFORM_MODE.adapterMode }}</el-tag>
              <el-tag size="small" type="info">build: {{ PLATFORM_MODE.buildStatus }}</el-tag>
            </div>
          </div>
        </el-col>
      </el-row>

      <div v-for="mod in judgeModules" :key="mod.id" class="panel section judge-module">
        <div class="section-head">
          <span>{{ mod.name }}</span>
          <div class="head-tags">
            <el-tag effect="dark">{{ mod.earned }} / {{ mod.totalPoints }} 分</el-tag>
            <el-tag :type="mod.state === 'evidence_generated' || mod.state === 'completed' ? 'success' : mod.state === 'in_progress' ? 'warning' : 'info'" size="small">
              {{ mod.stateLabel }}
            </el-tag>
          </div>
        </div>
        <el-table :data="mod.items" size="small" stripe>
          <el-table-column prop="title" label="评分项" width="200" />
          <el-table-column prop="points" label="分值" width="60" />
          <el-table-column label="状态" width="90">
            <template #default="{ row }">
              <el-tag :type="row.completed ? 'success' : 'info'" size="small">{{ row.completed ? '已完成' : '未完成' }}</el-tag>
            </template>
          </el-table-column>
          <el-table-column label="完成时间" width="160">
            <template #default="{ row }">{{ fmtTime(row.completedAt) }}</template>
          </el-table-column>
          <el-table-column prop="evidence" label="操作证据" min-width="240" show-overflow-tooltip />
        </el-table>
        <div class="module-evidence-hint">
          <template v-if="mod.id === 'three-editor'">
            导出 {{ exports3d.length }} 条 · 压缩记录 {{ three.compressionResults.length }} 条
            <span v-if="three.compressionResults[0]"> · 压缩比 {{ three.compressionResults[0].ratioPercent }}%</span>
          </template>
          <template v-else-if="mod.id === 'cad-editor'">CAD 导出 {{ exportsCad.length }} 条</template>
          <template v-else-if="mod.id === 'network'">组网测试 {{ net.testRecords.length }} 条 · 导出 {{ exportsNetwork.length }} 条</template>
          <template v-else-if="mod.id === 'digital-twin'">
            孪生证据 {{ twin.evidenceRecords.length }} 条 · 报警 {{ twin.alarms.length }} 条 · 同步 {{ twin.syncLatency }}ms
          </template>
        </div>
      </div>

      <div class="panel section">
        <div class="section-head">风险与后续真实接入说明</div>
        <el-collapse>
          <el-collapse-item v-for="note in ADAPTER_INTEGRATION_NOTES" :key="note.moduleId" :title="note.module">
            <ul class="adapter-list">
              <li v-for="(p, i) in note.points" :key="i">{{ p }}</li>
            </ul>
          </el-collapse-item>
        </el-collapse>
      </div>
    </div>

    <div v-show="viewMode === 'detail'">
    <el-row :gutter="16" class="summary-row">
      <el-col :span="5">
        <div class="panel stat">
          <div class="stat-label">招标总分</div>
          <div class="stat-val">{{ TOTAL_SCORE }} 分</div>
        </div>
      </el-col>
      <el-col :span="5">
        <div class="panel stat highlight">
          <div class="stat-label">当前得分</div>
          <div class="stat-val">{{ demo.totalEarnedPoints }} 分</div>
          <el-progress :percentage="demo.completionRate" :stroke-width="8" color="#4fc3f7" />
        </div>
      </el-col>
      <el-col :span="5">
        <div class="panel stat">
          <div class="stat-label">可演示得分上限</div>
          <div class="stat-val">{{ demo.demoAvailableMaxScore }} / {{ TOTAL_SCORE }}</div>
          <div class="stat-hint">当前可演示：全四大模块（30 分）</div>
        </div>
      </el-col>
      <el-col :span="4">
        <div class="panel stat">
          <div class="stat-label">已完成子项</div>
          <div class="stat-val">{{ demo.completedCount }} / {{ demo.totalItemCount }}</div>
        </div>
      </el-col>
      <el-col :span="5">
        <div class="panel stat">
          <div class="stat-label">操作日志</div>
          <div class="stat-val">{{ demo.logs.length }} 条</div>
        </div>
      </el-col>
    </el-row>

    <!-- 分模块评分明细 -->
    <div class="panel section" v-for="mod in judgeModules" :key="mod.id">
      <div class="section-head">
        <span>{{ mod.name }}</span>
        <el-tag effect="dark">{{ mod.earned }} / {{ mod.totalPoints }} 分</el-tag>
      </div>
      <el-table :data="mod.items" size="small" stripe>
        <el-table-column prop="title" label="评分项" width="140" />
        <el-table-column prop="description" label="验收说明" min-width="180" show-overflow-tooltip />
        <el-table-column prop="points" label="分值" width="60" />
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.completed ? 'success' : 'info'" size="small">
              {{ row.completed ? '已完成' : '未完成' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="完成时间" width="160">
          <template #default="{ row }">{{ fmtTime(row.completedAt) }}</template>
        </el-table-column>
        <el-table-column prop="evidence" label="操作证据" min-width="220" show-overflow-tooltip />
      </el-table>
    </div>

    <!-- 导出与测试证据 -->
    <el-row :gutter="16">
      <el-col :span="8">
        <div class="panel section">
          <div class="section-head">3D 导出记录</div>
          <el-table :data="exports3d" size="small" empty-text="暂无记录">
            <el-table-column prop="exportType" label="类型" width="80" />
            <el-table-column prop="fileName" label="文件" min-width="160" show-overflow-tooltip />
            <el-table-column prop="detail" label="详情" min-width="140" show-overflow-tooltip />
            <el-table-column label="时间" width="100">
              <template #default="{ row }">{{ fmtLogTime(row.timestamp).slice(-8) }}</template>
            </el-table-column>
          </el-table>
        </div>
      </el-col>
      <el-col :span="8">
        <div class="panel section">
          <div class="section-head">CAD 导出记录</div>
          <el-table :data="exportsCad" size="small" empty-text="暂无记录">
            <el-table-column prop="fileName" label="文件" min-width="140" show-overflow-tooltip />
            <el-table-column prop="detail" label="详情" min-width="120" show-overflow-tooltip />
            <el-table-column label="时间" width="100">
              <template #default="{ row }">{{ fmtLogTime(row.timestamp).slice(-8) }}</template>
            </el-table-column>
          </el-table>
        </div>
      </el-col>
      <el-col :span="8">
        <div class="panel section">
          <div class="section-head">组网导出记录</div>
          <el-table :data="exportsNetwork" size="small" empty-text="暂无记录">
            <el-table-column prop="fileName" label="文件" min-width="140" show-overflow-tooltip />
            <el-table-column prop="detail" label="详情" min-width="120" show-overflow-tooltip />
            <el-table-column label="时间" width="100">
              <template #default="{ row }">{{ fmtLogTime(row.timestamp).slice(-8) }}</template>
            </el-table-column>
          </el-table>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" style="margin-top: 16px">
      <el-col :span="24">
        <div class="panel section">
          <div class="section-head">3D 导出文件核验证据</div>
          <el-table :data="three.exportVerifyRows" size="small" stripe border>
            <el-table-column prop="item" label="核验项" width="120" />
            <el-table-column label="状态" width="80">
              <template #default="{ row }">
                <el-tag :type="row.generated ? 'success' : 'info'" size="small">
                  {{ row.generated ? '已生成' : '未生成' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="fileName" label="文件名" min-width="200" show-overflow-tooltip />
            <el-table-column label="生成时间" width="160">
              <template #default="{ row }">{{ fmtTime(row.generatedAt) }}</template>
            </el-table-column>
            <el-table-column prop="fileSize" label="体积/指标" width="110" />
            <el-table-column prop="extra" label="备注" min-width="140" show-overflow-tooltip />
            <el-table-column label="达标" width="70">
              <template #default="{ row }">
                <el-tag v-if="row.generated" :type="row.statusOk ? 'success' : 'warning'" size="small">
                  {{ row.statusOk ? '达标' : '未达标' }}
                </el-tag>
                <span v-else>—</span>
              </template>
            </el-table-column>
          </el-table>
          <p class="report-glb-note">GLB 为演示版占位文件，真实 glTF 导出接口已预留（Blender CLI / glTF-Transform / GLTFExporter）</p>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" style="margin-top: 16px">
      <el-col :span="12">
        <div class="panel section">
          <div class="section-head">3D 压缩明细</div>
          <el-table :data="three.compressionResults" size="small" empty-text="暂无压缩记录">
            <el-table-column prop="sourceFileName" label="原始 GLB" min-width="160" show-overflow-tooltip />
            <el-table-column prop="compressedFileName" label="压缩 GLB" min-width="160" show-overflow-tooltip />
            <el-table-column label="原始体积" width="90">
              <template #default="{ row }">{{ Math.round(row.originalSizeBytes / 1024) }} KB</template>
            </el-table-column>
            <el-table-column label="压缩后" width="90">
              <template #default="{ row }">{{ Math.round(row.compressedSizeBytes / 1024) }} KB</template>
            </el-table-column>
            <el-table-column label="压缩比" width="80">
              <template #default="{ row }">{{ row.ratioPercent }}%</template>
            </el-table-column>
            <el-table-column label="≤80%" width="70">
              <template #default="{ row }">
                <el-tag :type="row.ratioOk ? 'success' : 'danger'" size="small">{{ row.ratioOk ? '达标' : '否' }}</el-tag>
              </template>
            </el-table-column>
          </el-table>
          <el-table :data="three.uploadValidationResults" size="small" style="margin-top: 12px" empty-text="暂无上传验证">
            <el-table-column prop="fileName" label="文件" min-width="120" show-overflow-tooltip />
            <el-table-column label="完整性" width="80">
              <template #default="{ row }">
                {{ row.completenessPercent }}%
                <el-tag :type="row.completenessPercent >= 95 ? 'success' : 'warning'" size="small">
                  {{ row.completenessPercent >= 95 ? '达标' : '否' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="加载≤5s" width="90">
              <template #default>
                <el-tag :type="three.loadTimeOk ? 'success' : 'warning'" size="small">
                  {{ three.loadTimeOk ? `${three.loadTimeSec}s 达标` : three.lastLoadTimeMs ? '否' : '—' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="message" label="验证结果" min-width="180" show-overflow-tooltip />
          </el-table>
        </div>
      </el-col>
      <el-col :span="12">
        <div class="panel section">
          <div class="section-head">3D 场景对象与连线</div>
          <el-table :data="three.sceneObjects" size="small" max-height="160" empty-text="暂无 3D 对象">
            <el-table-column prop="name" label="对象" min-width="100" />
            <el-table-column prop="category" label="类别" width="80" />
            <el-table-column label="来源" width="70">
              <template #default="{ row }">{{ row.isCustom ? '外部' : '内置' }}</template>
            </el-table-column>
          </el-table>
          <el-table :data="three.connections" size="small" max-height="120" style="margin-top: 8px" empty-text="暂无连线">
            <el-table-column prop="label" label="连线" min-width="140" show-overflow-tooltip />
            <el-table-column prop="wireType" label="线型" width="70" />
          </el-table>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" style="margin-top: 16px">
      <el-col :span="24">
        <div class="panel section">
          <div class="section-head">数字孪生证据汇总</div>
          <el-row :gutter="12">
            <el-col :span="8">
              <div class="twin-sub">评分项完成</div>
              <div v-for="item in judgeModules.find(m => m.id === 'digital-twin')?.items ?? []" :key="item.id" class="twin-score-row">
                <el-tag :type="item.completed ? 'success' : 'info'" size="small">{{ item.completed ? '已完成' : '未完成' }}</el-tag>
                {{ item.title }} ({{ item.points }}分)
              </div>
            </el-col>
            <el-col :span="8">
              <div class="twin-sub">同步与上墙</div>
              <div class="twin-stat">上墙路数：{{ twin.camerasOnWallCount }}</div>
              <div class="twin-stat">键盘操作：{{ twin.keyboardActions.length }} 次</div>
              <div class="twin-stat">同步延迟：{{ twin.syncLatency }}ms {{ twin.syncLatency <= 200 ? '（达标）' : '' }}</div>
              <div class="twin-stat">预置点：{{ twin.presets.length }} · 轨迹：{{ twin.trackRecords.length }}</div>
            </el-col>
            <el-col :span="8">
              <div class="twin-sub">孪生导出</div>
              <el-table :data="exportsTwin" size="small" empty-text="暂无">
                <el-table-column prop="fileName" label="文件" min-width="140" show-overflow-tooltip />
                <el-table-column prop="detail" label="详情" min-width="120" show-overflow-tooltip />
              </el-table>
            </el-col>
          </el-row>
          <el-table :data="twin.evidenceRecords" size="small" stripe style="margin-top: 12px" max-height="200" empty-text="暂无孪生证据">
            <el-table-column label="时间" width="100">
              <template #default="{ row }">{{ fmtLogTime(row.timestamp).slice(-8) }}</template>
            </el-table-column>
            <el-table-column prop="category" label="类别" width="80" />
            <el-table-column prop="summary" label="摘要" min-width="200" show-overflow-tooltip />
            <el-table-column label="详情" min-width="180">
              <template #default="{ row }">
                {{ Object.entries(row.detail).map(([k,v]) => `${k}=${v}`).join(', ') }}
              </template>
            </el-table-column>
          </el-table>
          <el-table :data="twin.alarms" size="small" style="margin-top: 8px" max-height="160" empty-text="暂无孪生报警">
            <el-table-column prop="cameraName" label="设备" width="100" />
            <el-table-column prop="type" label="类型" width="80" />
            <el-table-column label="上墙" width="60">
              <template #default="{ row }">W{{ (row.wallCellId ?? 0) + 1 }}</template>
            </el-table-column>
            <el-table-column prop="responseMs" label="响应ms" width="80" />
            <el-table-column label="状态" width="70">
              <template #default="{ row }">
                <el-tag :type="row.active ? 'danger' : 'success'" size="small">{{ row.active ? '报警中' : '已解除' }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="触发" width="150">
              <template #default="{ row }">{{ fmtTime(row.triggeredAt) }}</template>
            </el-table-column>
          </el-table>
        </div>
      </el-col>
    </el-row>

    <el-row :gutter="16" style="margin-top: 16px">
      <el-col :span="14">
        <div class="panel section">
          <div class="section-head">组网测试记录（{{ net.testRecords.length }} 条）</div>
          <el-table :data="net.testRecords" size="small" stripe max-height="240" empty-text="请在组网模块执行测试">
            <el-table-column label="时间" width="100">
              <template #default="{ row }">{{ fmtLogTime(row.timestamp).slice(-8) }}</template>
            </el-table-column>
            <el-table-column prop="testType" label="测试类型" width="130" />
            <el-table-column prop="summary" label="结果摘要" min-width="180" show-overflow-tooltip />
            <el-table-column label="状态" width="70">
              <template #default="{ row }">
                <el-tag :type="row.status === 'pass' ? 'success' : 'danger'" size="small">{{ row.status }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="指标" min-width="140">
              <template #default="{ row }">
                <span v-for="(v, k) in row.metrics" :key="k" class="metric">{{ k }}={{ v }} </span>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-col>
      <el-col :span="10">
        <div class="panel section">
          <div class="section-head">数字孪生报警记录（{{ demo.alarmRecords.length }} 条）</div>
          <el-table :data="demo.alarmRecords" size="small" stripe max-height="240" empty-text="暂无报警记录">
            <el-table-column label="时间" width="90">
              <template #default="{ row }">{{ fmtLogTime(row.timestamp).slice(-8) }}</template>
            </el-table-column>
            <el-table-column label="级别" width="70">
              <template #default="{ row }">
                <el-tag :type="alarmLevelType(row.level)" size="small">{{ row.level }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="source" label="来源" width="90" />
            <el-table-column prop="message" label="内容" min-width="120" show-overflow-tooltip />
            <el-table-column prop="wallSlot" label="上墙" width="60" />
          </el-table>
        </div>
      </el-col>
    </el-row>

    <!-- 全部操作日志 -->
    <div class="panel section">
      <div class="section-head">全部操作日志（{{ demo.logs.length }} 条）</div>
      <el-table :data="demo.logs" size="small" stripe max-height="320">
        <el-table-column label="时间" width="160">
          <template #default="{ row }">{{ fmtLogTime(row.timestamp) }}</template>
        </el-table-column>
        <el-table-column prop="module" label="模块" width="110" />
        <el-table-column prop="action" label="操作" width="130" />
        <el-table-column label="状态" width="80">
          <template #default="{ row }">
            <el-tag :type="row.status === 'success' ? 'success' : row.status === 'warning' ? 'warning' : 'info'" size="small">
              {{ row.status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="message" label="结果" min-width="280" show-overflow-tooltip />
      </el-table>
    </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.report-center {
  max-width: 1400px;
}

.report-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 16px;
  flex-wrap: wrap;
  gap: 12px;
}

.title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #e8f4ff;
}

.subtitle {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-muted);
}

.header-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.panel {
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: 10px;
  padding: 16px;
  margin-bottom: 16px;
}

.stat {
  text-align: center;
  min-height: 100px;
}

.stat.highlight {
  border-color: rgba(79, 195, 247, 0.35);
}

.stat-label {
  font-size: 13px;
  color: var(--text-muted);
}

.stat-val {
  font-size: 28px;
  font-weight: 700;
  color: #4fc3f7;
  margin: 8px 0;
}

.stat-hint {
  font-size: 11px;
  color: var(--text-muted);
  line-height: 1.4;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 600;
  color: #e8f4ff;
  margin-bottom: 12px;
}

.metric {
  font-size: 11px;
  color: #4fc3f7;
  margin-right: 6px;
}

.three-valid {
  margin-top: 10px;
  padding: 8px;
  border-radius: 6px;
  background: rgba(102, 187, 106, 0.1);
  color: #66bb6a;
  font-size: 12px;

  &.custom {
    margin-top: 6px;
    background: rgba(79, 195, 247, 0.1);
    color: #4fc3f7;
  }
}

.report-glb-note {
  margin: 10px 0 0;
  font-size: 11px;
  color: #ffa726;
}

.twin-sub {
  font-size: 12px;
  font-weight: 600;
  color: #e8f4ff;
  margin-bottom: 8px;
}

.twin-stat {
  font-size: 12px;
  color: #8ba3c7;
  margin-bottom: 4px;
}

.twin-score-row {
  font-size: 11px;
  color: #8ba3c7;
  margin-bottom: 6px;
  display: flex;
  align-items: center;
  gap: 8px;
}

.head-tags {
  display: flex;
  gap: 8px;
  align-items: center;
}

.module-evidence-hint {
  margin-top: 10px;
  font-size: 11px;
  color: #4fc3f7;
}

.platform-mode {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  justify-content: center;
  margin-top: 8px;
}

.adapter-list {
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  color: #8ba3c7;
  line-height: 1.8;
}
</style>
